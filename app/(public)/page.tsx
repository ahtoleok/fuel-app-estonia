import CheapestCard from "@/components/CheapestCard";
import LocationPrompt from "@/components/LocationPrompt";
import StationListClient from "@/components/StationListClient";
import { loadStationsWithMergedPrices } from "@/lib/priceMerge";

export const dynamic = "force-dynamic";

export default async function Home() {
  const stations = await loadStationsWithMergedPrices();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-4">
      <LocationPrompt />
      <CheapestCard stations={stations} />
      {/* <AdSlot /> */}
      {stations.length === 0 ? (
        <p className="rounded-xl border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500">
          Tanklasid pole veel laetud. Käivita <code>pnpm seed</code> pärast
          Supabase migratsioonide rakendamist.
        </p>
      ) : (
        <StationListClient stations={stations} />
      )}
    </main>
  );
}
