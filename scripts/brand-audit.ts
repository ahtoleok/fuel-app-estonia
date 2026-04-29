import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  const { data, error } = await supabase
    .from("stations")
    .select("id, brand, name, address")
    .order("name");
  if (error) throw error;

  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    const key = row.brand ?? "(no brand)";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  console.log(`Brand distribution (${data?.length ?? 0} stations):`);
  for (const [brand, n] of sorted) {
    console.log(`  ${String(n).padStart(3)} × ${brand}`);
  }

  console.log("\nStations with NULL brand:");
  for (const row of data ?? []) {
    if (!row.brand) {
      console.log(`  - "${row.name}" — ${row.address ?? "(no address)"}`);
    }
  }

  console.log("\nStations matching Kivila or Kristiine:");
  for (const row of data ?? []) {
    if (
      row.name.toLowerCase().includes("kivila") ||
      row.address?.toLowerCase().includes("kivila") ||
      row.name.toLowerCase().includes("kristiine") ||
      row.address?.toLowerCase().includes("kristiine")
    ) {
      console.log(
        `  - brand="${row.brand ?? "NULL"}" | name="${row.name}" | addr="${row.address ?? ""}"`,
      );
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
