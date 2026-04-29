import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const placesKey = process.env.GOOGLE_PLACES_API_KEY;
if (!url || !key || !placesKey) {
  console.error("Missing env vars");
  process.exit(1);
}
const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type PlaceResult = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  primaryType?: string;
};

async function nearbySearch(
  lat: number,
  lng: number,
  radius: number,
): Promise<PlaceResult[]> {
  const res = await fetch(
    "https://places.googleapis.com/v1/places:searchNearby",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": placesKey!,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.location,places.primaryType",
      },
      body: JSON.stringify({
        includedTypes: ["gas_station"],
        maxResultCount: 20,
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius,
          },
        },
      }),
    },
  );
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Places ${res.status}: ${t.slice(0, 200)}`);
  }
  const data = (await res.json()) as { places?: PlaceResult[] };
  return data.places ?? [];
}

function haversine(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function main() {
  // Grid covering Tallinn admin area (roughly 22km x 16km).
  // 24 cells of 2.5km radius — gives full coverage with overlap and
  // stays under the 20-result cap per call.
  const cells: Array<[number, number]> = [];
  for (let lat = 59.36; lat < 59.51; lat += 0.04) {
    for (let lng = 24.58; lng < 24.96; lng += 0.07) {
      cells.push([lat, lng]);
    }
  }
  console.log(`Sweeping ${cells.length} cells...`);

  const found = new Map<string, PlaceResult>();
  for (const [lat, lng] of cells) {
    try {
      const results = await nearbySearch(lat, lng, 2500);
      for (const p of results) found.set(p.id, p);
      console.log(
        `  ${lat.toFixed(3)}, ${lng.toFixed(3)} → ${results.length}  (unique: ${found.size})`,
      );
    } catch (e) {
      console.error(`  ${lat}, ${lng}: ${String(e).slice(0, 100)}`);
    }
    await new Promise((r) => setTimeout(r, 80));
  }

  console.log(
    `\nGoogle has ${found.size} unique gas_stations in the Tallinn area.`,
  );

  // Compare against DB
  const { data: ours, error } = await supabase
    .from("stations")
    .select("id, name, brand, lat, lng, google_place_id");
  if (error) throw error;

  const knownPlaceIds = new Set<string>();
  for (const s of ours ?? []) {
    if (s.google_place_id) knownPlaceIds.add(s.google_place_id);
  }
  console.log(`We have ${ours?.length ?? 0} stations, ${knownPlaceIds.size} with google_place_id`);

  // Identify missing
  const missing: Array<PlaceResult & { closest_ours_dist: number; closest_ours_name: string | null }> = [];
  for (const [pid, p] of found) {
    if (knownPlaceIds.has(pid)) continue;
    if (!p.location) continue;

    let closestDist = Number.POSITIVE_INFINITY;
    let closestName: string | null = null;
    for (const s of (ours ?? []) as Array<{ name: string; lat: number; lng: number }>) {
      const d = haversine(p.location.latitude, p.location.longitude, s.lat, s.lng);
      if (d < closestDist) {
        closestDist = d;
        closestName = s.name;
      }
    }

    // If closest is within 50m, it's the same station (we just don't have place_id stored)
    if (closestDist < 50) continue;

    missing.push({ ...p, closest_ours_dist: closestDist, closest_ours_name: closestName });
  }

  // Filter out stations OUTSIDE the Tallinn bbox (Google sometimes returns a few from neighbouring municipalities)
  const inTallinn = missing.filter(
    (m) =>
      m.location &&
      m.location.latitude >= 59.34 &&
      m.location.latitude <= 59.52 &&
      m.location.longitude >= 24.55 &&
      m.location.longitude <= 24.97,
  );

  console.log(`\n=== ${inTallinn.length} stations Google has that we don't ===\n`);
  for (const m of inTallinn) {
    console.log(`  ${m.displayName?.text ?? "(unnamed)"}`);
    console.log(`    addr: ${m.formattedAddress ?? "(none)"}`);
    console.log(`    coord: ${m.location?.latitude}, ${m.location?.longitude}`);
    console.log(
      `    closest ours: "${m.closest_ours_name}" @ ${Math.round(m.closest_ours_dist)}m`,
    );
    console.log(`    place_id: ${m.id}`);
    console.log("");
  }

  writeFileSync(
    "./missing-stations.json",
    JSON.stringify(inTallinn, null, 2),
  );
  console.log(`Full list: ./missing-stations.json`);

  if (inTallinn.length > 0) {
    console.log(
      `\nIf these look real, run: pnpm exec tsx --env-file=.env.local scripts/add-missing-stations.ts`,
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
