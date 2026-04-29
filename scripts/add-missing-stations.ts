import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing env vars");
  process.exit(1);
}
const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// place_ids of stations to add (from missing-stations.json — chosen by hand)
const PLACE_IDS_TO_ADD = [
  "ChIJ13aCk8y_kkYRHqbIt69y63w", // Neste @ Pärnu mnt. 556C, Laagri
  "ChIJX9vBXQDrkkYRoWEBjfGmXaY", // Jetoil Peetri
  "ChIJ0TAmdRLrkkYRZrNd6yndmnk", // Moya
  "ChIJuYSL3o2TkkYRi5PV1L9oCJg", // Alexela Vanasadama
  "ChIJhcw8VwDtkkYRtW9La7nuh3U", // Alexela Mustakivi tankla
  "ChIJ-fifkqPtkkYRg_ESoefSIS8", // Jetoil Betooni
];

type Missing = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
};

function shortAddr(formatted: string): string | null {
  return formatted.split(",")[0]?.trim() || null;
}

function inferBrand(name: string): string | null {
  const brands = [
    "Neste",
    "Circle K",
    "Olerex",
    "Alexela",
    "Jetoil",
    "Moya",
    "Krooning",
    "Terminal Oil",
    "Eesti Gaas",
    "Elenger",
  ];
  const lower = name.toLowerCase();
  for (const b of brands) {
    if (lower.includes(b.toLowerCase())) return b;
  }
  return null;
}

async function main() {
  const all = JSON.parse(
    readFileSync("./missing-stations.json", "utf8"),
  ) as Missing[];
  const toAdd = all.filter((p) => PLACE_IDS_TO_ADD.includes(p.id));

  if (toAdd.length !== PLACE_IDS_TO_ADD.length) {
    console.warn(
      `Expected ${PLACE_IDS_TO_ADD.length} stations in report; found ${toAdd.length}`,
    );
  }

  let added = 0;
  let failed = 0;

  for (const p of toAdd) {
    if (!p.location) {
      console.error(`✗ ${p.id} has no location`);
      failed++;
      continue;
    }
    const name = p.displayName?.text ?? "Unknown station";
    const address = p.formattedAddress ? shortAddr(p.formattedAddress) : null;
    const brand = inferBrand(name);

    const { error } = await supabase.from("stations").insert({
      name,
      brand,
      address,
      lat: p.location.latitude,
      lng: p.location.longitude,
      google_place_id: p.id,
    });

    if (error) {
      console.error(`✗ ${name}: ${error.message}`);
      failed++;
      continue;
    }
    console.log(
      `✓ ${name}  ${address ?? "(no addr)"}  brand=${brand ?? "(none)"}`,
    );
    added++;
  }

  console.log(`\n=== Done === Added: ${added}  Failed: ${failed}`);

  const { count } = await supabase
    .from("stations")
    .select("*", { count: "exact", head: true });
  console.log(`Total stations now: ${count}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
