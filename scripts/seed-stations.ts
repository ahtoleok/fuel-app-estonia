import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Tallinn bounding box: south, west, north, east
const TALLINN_BBOX = "59.35,24.55,59.50,24.95";
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

const QUERY = `
[out:json][timeout:60];
(
  node["amenity"="fuel"](${TALLINN_BBOX});
  way["amenity"="fuel"](${TALLINN_BBOX});
);
out center tags;
`;

type OverpassEl = {
  type: "node" | "way";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

async function main() {
  console.log("Fetching Tallinn fuel stations from OpenStreetMap...");
  const res = await fetch(OVERPASS_URL, {
    method: "POST",
    body: "data=" + encodeURIComponent(QUERY),
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      "User-Agent": "ahto-leok-fuel-price-mvp/0.1 (seed script)",
    },
  });
  if (!res.ok) {
    throw new Error(`Overpass API ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as { elements: OverpassEl[] };

  const rows = data.elements
    .map((el) => {
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      const tags = el.tags ?? {};
      if (lat == null || lng == null) return null;

      const name = tags.name ?? tags.brand;
      if (!name) return null; // skip OSM entries without name OR brand
      const brand = tags.brand ?? null;
      const address =
        [tags["addr:street"], tags["addr:housenumber"]]
          .filter(Boolean)
          .join(" ") || null;

      return { osm_id: el.id, name, brand, address, lat, lng };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  console.log(`Got ${rows.length} stations. Upserting into Supabase...`);
  const { error } = await supabase
    .from("stations")
    .upsert(rows, { onConflict: "osm_id" });
  if (error) throw error;

  const { count } = await supabase
    .from("stations")
    .select("*", { count: "exact", head: true });
  console.log(`Done. Total stations in DB: ${count}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
