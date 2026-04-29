import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const PLACES_KEY = process.env.GOOGLE_PLACES_API_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("Missing Supabase env vars");
  process.exit(1);
}
if (!PLACES_KEY) {
  console.error("Missing GOOGLE_PLACES_API_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, PLACES_KEY ? SUPABASE_KEY : "", {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Station = {
  id: string;
  name: string;
  brand: string | null;
  address: string | null;
  lat: number;
  lng: number;
};

type PlaceResult = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  types?: string[];
};

type EnrichedPlace = PlaceResult & { distance: number };

type VerifyResult = {
  station: Station;
  status: "exact" | "near" | "no_match" | "error";
  radius_used: number;
  candidates: EnrichedPlace[];
  error?: string;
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
        "X-Goog-Api-Key": PLACES_KEY!,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.location,places.types",
      },
      body: JSON.stringify({
        includedTypes: ["gas_station"],
        maxResultCount: 5,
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
    const txt = await res.text();
    throw new Error(`Places API ${res.status}: ${txt.slice(0, 300)}`);
  }
  const data = (await res.json()) as { places?: PlaceResult[] };
  return data.places ?? [];
}

function haversineMeters(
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

async function verify(station: Station): Promise<VerifyResult> {
  // Strict 50m first
  let results = await nearbySearch(station.lat, station.lng, 50);
  let radius_used = 50;
  if (results.length === 0) {
    results = await nearbySearch(station.lat, station.lng, 200);
    radius_used = 200;
  }

  if (results.length === 0) {
    return { station, status: "no_match", radius_used, candidates: [] };
  }

  const enriched: EnrichedPlace[] = results.map((p) => ({
    ...p,
    distance: p.location
      ? haversineMeters(
          station.lat,
          station.lng,
          p.location.latitude,
          p.location.longitude,
        )
      : Number.POSITIVE_INFINITY,
  }));
  enriched.sort((a, b) => a.distance - b.distance);
  const closest = enriched[0];

  let status: VerifyResult["status"];
  if (closest.distance <= 50) status = "exact";
  else if (closest.distance <= 200) status = "near";
  else status = "no_match";

  return { station, status, radius_used, candidates: enriched };
}

async function main() {
  const { data, error } = await supabase
    .from("stations")
    .select("id, name, brand, address, lat, lng")
    .order("name");
  if (error) throw error;
  const stations = (data ?? []) as Station[];

  console.log(`Verifying ${stations.length} stations against Google Places...\n`);

  const results: VerifyResult[] = [];
  let exact = 0;
  let near = 0;
  let noMatch = 0;
  let errored = 0;

  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const idx = `[${(i + 1).toString().padStart(3)}/${stations.length}]`;
    try {
      const v = await verify(s);
      results.push(v);
      if (v.status === "exact") {
        exact++;
        console.log(
          `${idx} ✅ ${Math.round(v.candidates[0].distance)}m  ${s.name}`,
        );
      } else if (v.status === "near") {
        near++;
        console.log(
          `${idx} ⚠️  ${Math.round(v.candidates[0].distance)}m  ${s.name}`,
        );
      } else {
        noMatch++;
        console.log(`${idx} ❌ no match  ${s.name}`);
      }
    } catch (e) {
      errored++;
      const msg = String(e);
      results.push({
        station: s,
        status: "error",
        radius_used: 0,
        candidates: [],
        error: msg,
      });
      console.log(`${idx} ⛔ ERROR  ${s.name}: ${msg.slice(0, 120)}`);
    }
    // Small delay to be polite to the API
    await new Promise((r) => setTimeout(r, 30));
  }

  console.log("\n=== Summary ===");
  console.log(`✅ Exact (≤50m):       ${exact}`);
  console.log(`⚠️  Near (50-200m):     ${near}`);
  console.log(`❌ No match (>200m):   ${noMatch}`);
  console.log(`⛔ Errors:             ${errored}`);
  console.log(`Total:                ${stations.length}`);

  const reportPath = "./station-verification-report.json";
  writeFileSync(reportPath, JSON.stringify(results, null, 2));
  console.log(`\nFull report written to: ${reportPath}`);

  const flagged = results.filter(
    (r) => r.status === "near" || r.status === "no_match",
  );
  if (flagged.length > 0) {
    console.log(`\n=== ${flagged.length} stations to review ===`);
    for (const r of flagged) {
      const top = r.candidates[0];
      console.log(
        `\n${r.status === "no_match" ? "❌" : "⚠️"}  ${r.station.name}`,
      );
      console.log(
        `   ours:    ${r.station.address ?? "(no addr)"}  @ ${r.station.lat.toFixed(6)}, ${r.station.lng.toFixed(6)}`,
      );
      if (top) {
        console.log(
          `   google:  ${top.displayName?.text ?? "(unnamed)"}  @ ${Math.round(top.distance)}m away`,
        );
        console.log(`   addr:    ${top.formattedAddress ?? "(none)"}`);
      } else {
        console.log("   google:  no gas_station found within 200m");
      }
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
