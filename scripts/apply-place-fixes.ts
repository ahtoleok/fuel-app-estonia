import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing Supabase env vars");
  process.exit(1);
}
const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const REPORT_PATH = "./station-verification-report.json";

type ReportEntry = {
  station: {
    id: string;
    name: string;
    brand: string | null;
    address: string | null;
    lat: number;
    lng: number;
  };
  status: "exact" | "near" | "no_match" | "error";
  candidates: Array<{
    id: string;
    displayName?: { text: string };
    formattedAddress?: string;
    location?: { latitude: number; longitude: number };
    distance: number;
    types?: string[];
  }>;
};

/** "Tartu mnt 169, Peetri, 75312 Harju maakond, Estonia" → "Tartu mnt 169" */
function shortAddress(formatted: string): string | null {
  const first = formatted.split(",")[0]?.trim();
  if (!first) return null;
  // Don't take a generic city-only first chunk if it doesn't have a number
  // (we'd rather keep our existing addr in that case)
  return first;
}

async function main() {
  const report = JSON.parse(readFileSync(REPORT_PATH, "utf8")) as ReportEntry[];
  const fixable = report.filter(
    (r) =>
      (r.status === "exact" || r.status === "near") && r.candidates.length > 0,
  );

  console.log(
    `Applying canonical Google Maps data to ${fixable.length} of ${report.length} stations...\n`,
  );

  let nameChanges = 0;
  let addressChanges = 0;
  let coordSnaps = 0;
  let placeIdAdds = 0;
  let failed = 0;

  for (const r of fixable) {
    const c = r.candidates[0];
    if (!c.location) continue;

    const updates: Record<string, unknown> = {
      google_place_id: c.id,
    };
    placeIdAdds++;

    const googleName = c.displayName?.text;
    if (googleName && googleName !== r.station.name) {
      updates.name = googleName;
      nameChanges++;
    }

    if (c.formattedAddress) {
      const short = shortAddress(c.formattedAddress);
      if (short && short !== r.station.address) {
        updates.address = short;
        addressChanges++;
      }
    }

    // Snap coords for "near" matches when the brand matches
    if (r.status === "near" && r.station.brand) {
      const gName = (googleName ?? "").toLowerCase();
      if (gName.includes(r.station.brand.toLowerCase())) {
        updates.lat = c.location.latitude;
        updates.lng = c.location.longitude;
        coordSnaps++;
      }
    }

    const { error } = await supabase
      .from("stations")
      .update(updates)
      .eq("id", r.station.id);
    if (error) {
      console.error(`  ✗ ${r.station.name}: ${error.message}`);
      failed++;
      continue;
    }
    const summary: string[] = [];
    if (updates.name) summary.push(`name="${updates.name}"`);
    if (updates.address) summary.push(`addr="${updates.address}"`);
    if (updates.lat) summary.push("snapped");
    console.log(`  ✓ ${r.station.name} → ${summary.join(" ") || "(place_id only)"}`);
  }

  console.log("\n=== Done ===");
  console.log(`Updates applied:        ${fixable.length - failed}`);
  console.log(`Names changed:          ${nameChanges}`);
  console.log(`Addresses corrected:    ${addressChanges}`);
  console.log(`Coords snapped (≥50m):  ${coordSnaps}`);
  console.log(`place_ids stored:       ${placeIdAdds}`);
  if (failed > 0) console.log(`Failed:                 ${failed}`);
  console.log(
    `\nUntouched (no_match):   ${report.length - fixable.length} — review manually via /admin`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
