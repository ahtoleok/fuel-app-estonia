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

type Candidate = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  dist: number;
  isFuel: boolean;
  brandMatch: boolean;
};
type Possible = {
  station: {
    id: string;
    name: string;
    brand: string | null;
    address: string | null;
    lat: number;
    lng: number;
  };
  candidates: Candidate[];
};

function shortAddr(formatted: string): string | null {
  return formatted.split(",")[0]?.trim() ?? null;
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").replace(/\btn\b\.?/g, "").trim();
}

async function main() {
  const data = JSON.parse(readFileSync("./manual-review.json", "utf8")) as {
    possibles: Possible[];
  };

  let accepted = 0;
  let skipped = 0;

  for (const { station, candidates } of data.possibles) {
    const top = candidates[0];
    if (!top) {
      skipped++;
      continue;
    }

    const ourAddr = normalize(station.address ?? "");
    const googleAddrShort = top.formattedAddress
      ? shortAddr(top.formattedAddress)
      : null;
    const googleAddrNorm = googleAddrShort ? normalize(googleAddrShort) : "";

    let reason = "";
    let accept = false;

    if (
      ourAddr &&
      googleAddrNorm &&
      (ourAddr === googleAddrNorm ||
        googleAddrNorm.includes(ourAddr) ||
        ourAddr.includes(googleAddrNorm))
    ) {
      accept = true;
      reason = `addr match ("${googleAddrShort}")`;
    } else if (top.dist < 50 && top.brandMatch) {
      accept = true;
      reason = `${Math.round(top.dist)}m + brand`;
    }

    if (!accept) {
      console.log(`  SKIP ${station.name}: no strong evidence`);
      skipped++;
      continue;
    }

    const updates: Record<string, unknown> = { google_place_id: top.id };
    if (top.displayName?.text) updates.name = top.displayName.text;
    if (googleAddrShort) updates.address = googleAddrShort;

    const { error } = await supabase
      .from("stations")
      .update(updates)
      .eq("id", station.id);
    if (error) {
      console.error(`  FAIL ${station.name}: ${error.message}`);
      skipped++;
      continue;
    }
    accepted++;
    console.log(`  ✓ ${station.name} → ${top.displayName?.text} (${reason})`);
  }

  console.log(`\n=== Done === Accepted: ${accepted}  Skipped: ${skipped}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
