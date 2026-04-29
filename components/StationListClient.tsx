"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import StationCard from "./StationCard";
import type { Station } from "@/lib/types";
import { useLocation } from "@/lib/location/LocationContext";
import { haversineKm } from "@/lib/distance";

export default function StationListClient({
  stations,
}: {
  stations: Station[];
}) {
  const [query, setQuery] = useState("");
  const loc = useLocation();
  const userLoc =
    loc.status === "granted" && loc.lat != null && loc.lng != null
      ? { lat: loc.lat, lng: loc.lng }
      : null;

  // Decorate with distance + sort by it when location is available.
  const decorated = useMemo(() => {
    const list = stations.map((s) => ({
      station: s,
      distance: userLoc
        ? haversineKm(userLoc.lat, userLoc.lng, s.lat, s.lng)
        : null,
    }));
    if (userLoc) list.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
    return list;
  }, [stations, userLoc]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return decorated;
    return decorated.filter((row) => {
      const s = row.station;
      const haystack = [s.name, s.brand, s.address]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [decorated, query]);

  return (
    <>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
          aria-hidden
        />
        <input
          id="station-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Otsi tanklat või tänavalt…"
          aria-label="Otsi tanklat"
          className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900"
        />
      </div>

      <section className="flex flex-col gap-3">
        {filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
            Otsingule <span className="font-medium">&ldquo;{query}&rdquo;</span>{" "}
            ei leitud tanklaid.
          </p>
        ) : (
          filtered.map(({ station, distance }) => (
            <StationCard
              key={station.id}
              station={station}
              distanceKm={distance ?? undefined}
            />
          ))
        )}
      </section>
    </>
  );
}
