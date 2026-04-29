import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PATTERNS: Array<{ brand: string; test: RegExp }> = [
  { brand: "Circle K", test: /\bcircle\s*k\b/i },
  { brand: "Eesti Gaas", test: /\beesti\s*gaas\b/i },
  { brand: "Alexela", test: /\balexela\b/i },
  { brand: "Olerex", test: /\bolerex\b/i },
  { brand: "Neste", test: /\bneste\b/i },
  { brand: "Jetoil", test: /\bjetoil\b/i },
  { brand: "Elenger", test: /\belenger\b/i },
  { brand: "Krooning", test: /\bkrooning\b/i },
  { brand: "Terminal Oil", test: /\bterminal\b/i },
  { brand: "Moya", test: /\bmoya\b/i },
  { brand: "Premium 7", test: /\bpremium\s*7\b/i },
];

async function main() {
  const { data, error } = await supabase
    .from("stations")
    .select("id, name, brand")
    .is("brand", null);
  if (error) throw error;

  if (!data?.length) {
    console.log("No NULL-brand stations.");
    return;
  }

  console.log(`Found ${data.length} NULL-brand stations. Detecting…`);
  let fixed = 0;
  let skipped = 0;
  for (const s of data) {
    const match = PATTERNS.find((p) => p.test.test(s.name));
    if (!match) {
      console.log(`  - SKIP "${s.name}" (no pattern match)`);
      skipped++;
      continue;
    }
    const { error: upErr } = await supabase
      .from("stations")
      .update({ brand: match.brand })
      .eq("id", s.id);
    if (upErr) {
      console.error(`  - FAIL "${s.name}": ${upErr.message}`);
      continue;
    }
    console.log(`  - OK   "${s.name}" → ${match.brand}`);
    fixed++;
  }
  console.log(`\nFixed ${fixed}, skipped ${skipped}.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
