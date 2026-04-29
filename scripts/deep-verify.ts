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
  primaryType?: string;
  types?: string[];
};

type Enriched = PlaceResult & {
  dist: number;
  isFuel: boolean;
  brandMatch: boolean;
};

async function textSearch(
  query: string,
  bias: { lat: number; lng: number },
): Promise<PlaceResult[]> {
  const res = await fetch(
    "https://places.googleapis.com/v1/places:searchText",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": placesKey!,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.location,places.primaryType,places.types",
      },
      body: JSON.stringify({
        textQuery: query,
        maxResultCount: 5,
        locationBias: {
          circle: {
            center: { latitude: bias.lat, longitude: bias.lng },
            radius: 10000,
          },
        },
      }),
    },
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Text Search ${res.status}: ${txt.slice(0, 200)}`);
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

function shortAddr(formatted: string): string | null {
  const first = formatted.split(",")[0]?.trim();
  return first || null;
}

async function lookupOne(s: Station): Promise<{
  status: "auto" | "possible" | "manual";
  candidates: Enriched[];
}> {
  const queries: string[] = [];
  // Most specific first
  if (s.name && s.brand && !s.name.toLowerCase().includes(s.brand.toLowerCase())) {
    queries.push(`${s.brand} ${s.name} Tallinn`);
  }
  queries.push(`${s.name} Tallinn`);
  if (s.address) queries.push(`${s.brand ?? s.name} ${s.address}`);

  let results: PlaceResult[] = [];
  for (const q of queries) {
    try {
      const r = await textSearch(q, { lat: s.lat, lng: s.lng });
      if (r.length > 0) {
        results = r;
        break;
      }
    } catch (e) {
      console.error(`  text search failed for "${q}":`, String(e).slice(0, 100));
    }
    await new Promise((r) => setTimeout(r, 80));
  }

  if (results.length === 0) {
    return { status: "manual", candidates: [] };
  }

  const enriched: Enriched[] = results.map((p) => {
    const dist = p.location
      ? haversine(s.lat, s.lng, p.location.latitude, p.location.longitude)
      : Number.POSITIVE_INFINITY;
    const types = p.types ?? [];
    const isFuel =
      types.includes("gas_station") || p.primaryType === "gas_station";
    const brand = (s.brand ?? "").toLowerCase();
    const dispName = (p.displayName?.text ?? "").toLowerCase();
    const brandMatch = brand ? dispName.includes(brand) : false;
    return { ...p, dist, isFuel, brandMatch };
  });
  enriched.sort((a, b) => a.dist - b.dist);

  const top = enriched[0];

  // AUTO: result is a gas station AND brand matches AND within 5km
  if (top.isFuel && top.brandMatch && top.dist < 5000) {
    return { status: "auto", candidates: enriched };
  }

  // POSSIBLE: at least one signal of correctness
  if ((top.isFuel && top.dist < 1000) || (top.brandMatch && top.dist < 5000)) {
    return { status: "possible", candidates: enriched };
  }

  return { status: "manual", candidates: enriched };
}

async function main() {
  const { data, error } = await supabase
    .from("stations")
    .select("id, name, brand, address, lat, lng")
    .is("google_place_id", null);
  if (error) throw error;
  const stations = (data ?? []) as Station[];

  console.log(`Deep-verifying ${stations.length} unverified stations...\n`);

  const autos: { s: Station; m: Enriched }[] = [];
  const possibles: { s: Station; cs: Enriched[] }[] = [];
  const manuals: { s: Station; cs: Enriched[] }[] = [];

  for (const s of stations) {
    process.stdout.write(`  ${s.name.padEnd(40).slice(0, 40)} `);
    const r = await lookupOne(s);
    if (r.status === "auto") {
      autos.push({ s, m: r.candidates[0] });
      console.log(
        `✅ ${r.candidates[0].displayName?.text} @ ${Math.round(r.candidates[0].dist)}m`,
      );
    } else if (r.status === "possible") {
      possibles.push({ s, cs: r.candidates });
      console.log(
        `⚠️  ${r.candidates[0].displayName?.text} @ ${Math.round(r.candidates[0].dist)}m`,
      );
    } else {
      manuals.push({ s, cs: r.candidates });
      console.log(`❌ no good match`);
    }
    await new Promise((r) => setTimeout(r, 80));
  }

  // Apply auto-fixes
  for (const { s, m } of autos) {
    const updates: Record<string, unknown> = { google_place_id: m.id };
    if (m.displayName?.text) updates.name = m.displayName.text;
    if (m.formattedAddress) {
      const a = shortAddr(m.formattedAddress);
      if (a) updates.address = a;
    }
    if (m.location && m.dist > 200) {
      updates.lat = m.location.latitude;
      updates.lng = m.location.longitude;
    }
    await supabase.from("stations").update(updates).eq("id", s.id);
  }

  console.log("\n=== Deep Verify Summary ===");
  console.log(`Auto-applied:        ${autos.length}`);
  console.log(`Possible (review):   ${possibles.length}`);
  console.log(`No good match:       ${manuals.length}`);

  // Detailed report
  const reportPath = "./manual-review.json";
  const reportData = {
    possibles: possibles.map((p) => ({
      station: p.s,
      candidates: p.cs.slice(0, 3),
    })),
    manuals: manuals.map((m) => ({
      station: m.s,
      candidates: m.cs.slice(0, 3),
    })),
  };
  writeFileSync(reportPath, JSON.stringify(reportData, null, 2));
  console.log(`\nDetail: ${reportPath}`);

  if (possibles.length > 0) {
    console.log("\n=== POSSIBLE matches — please confirm ===");
    for (const { s, cs } of possibles) {
      console.log(`\n  ${s.name}  (id ${s.id})`);
      console.log(`  Current: "${s.address ?? "(no addr)"}"  brand=${s.brand}`);
      for (let i = 0; i < Math.min(2, cs.length); i++) {
        const c = cs[i];
        console.log(
          `    [${i + 1}] ${c.displayName?.text} @ ${Math.round(c.dist)}m  ${c.brandMatch ? "✓brand" : "✗brand"}  ${c.isFuel ? "✓fuel" : "✗fuel"}`,
        );
        console.log(`        ${c.formattedAddress ?? "(no addr)"}`);
      }
    }
  }

  if (manuals.length > 0) {
    console.log("\n=== MANUAL only — needs your eyes on Google Maps ===");
    for (const { s } of manuals) {
      console.log(
        `  ${s.name}  brand=${s.brand}  addr="${s.address ?? "(none)"}"  coord=${s.lat.toFixed(5)},${s.lng.toFixed(5)}`,
      );
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
