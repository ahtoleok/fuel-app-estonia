"use client";

import dynamic from "next/dynamic";
import type { Station } from "@/lib/types";

const StationMap = dynamic(() => import("./StationMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-zinc-400">
      Laeb kaarti…
    </div>
  ),
});

export default function StationMapLoader({
  stations,
}: {
  stations: Station[];
}) {
  return <StationMap stations={stations} />;
}
