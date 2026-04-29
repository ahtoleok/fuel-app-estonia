import { loadStationsWithMergedPrices } from "@/lib/priceMerge";
import LocationPrompt from "@/components/LocationPrompt";
import StationMapLoader from "@/components/map/StationMapLoader";

export const revalidate = 0;
export const metadata = { title: "Kaart — Kütusehind.ee" };

export default async function KaartPage() {
  const stations = await loadStationsWithMergedPrices();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-3 py-3">
      <LocationPrompt />
      {/* Explicit viewport-based height — flex-1 alone doesn't always
          resolve through the (public) layout chain on this route. */}
      <div className="h-[calc(100svh-240px)] min-h-[400px] w-full overflow-hidden rounded-2xl border border-zinc-200 shadow-sm">
        <StationMapLoader stations={stations} />
      </div>
    </main>
  );
}
