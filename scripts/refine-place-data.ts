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
  status: string;
};

const GENERIC = new Set(["parkla", "tallinn", "eesti", "estonia"]);

function isBadAddress(addr: string | null): boolean {
  if (!addr) return false;
  const lower = addr.toLowerCase().trim();
  if (GENERIC.has(lower)) return true;
  // postcode-only ("10919 Tallinn")
  if (/^\d{4,5}\s/.test(addr.trim())) return true;
  // No digit at all = no street number, probably city/locality only
  if (!/\d/.test(addr)) return true;
  return false;
}

async function main() {
  const report = JSON.parse(readFileSync(REPORT_PATH, "utf8")) as ReportEntry[];
  const origMap = new Map(report.map((r) => [r.station.id, r.station]));

  const { data: current, error } = await supabase
    .from("stations")
    .select("id, name, brand, address, google_place_id");
  if (error) throw error;

  let addrFixed = 0;
  let nameReverted = 0;
  let placeIdCleared = 0;

  for (const s of (current ?? []) as Array<{
    id: string;
    name: string;
    brand: string | null;
    address: string | null;
    google_place_id: string | null;
  }>) {
    const orig = origMap.get(s.id);
    if (!orig) continue;

    const updates: Record<string, unknown> = {};

    if (isBadAddress(s.address)) {
      const fallback = isBadAddress(orig.address) ? null : orig.address;
      updates.address = fallback;
      addrFixed++;
    }

    // Brand mismatch in name → Google matched a different business nearby.
    // Revert name AND clear place_id (since it points to the wrong place).
    if (
      s.brand &&
      !s.name.toLowerCase().includes(s.brand.toLowerCase())
    ) {
      updates.name = orig.name;
      updates.google_place_id = null;
      nameReverted++;
      placeIdCleared++;
    }

    if (Object.keys(updates).length > 0) {
      const { error: uerr } = await supabase
        .from("stations")
        .update(updates)
        .eq("id", s.id);
      if (uerr) {
        console.error(`  ✗ ${s.name}: ${uerr.message}`);
        continue;
      }
      const summary: string[] = [];
      if ("address" in updates)
        summary.push(`addr="${updates.address ?? "(null)"}"`);
      if ("name" in updates) summary.push(`name reverted to "${updates.name}"`);
      if ("google_place_id" in updates) summary.push("place_id cleared");
      console.log(`  ⟲ ${s.name} → ${summary.join(", ")}`);
    }
  }

  console.log("\n=== Refinement Summary ===");
  console.log(`Bad addresses fixed:     ${addrFixed}`);
  console.log(`Names reverted:          ${nameReverted}`);
  console.log(`place_ids cleared:       ${placeIdCleared}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
