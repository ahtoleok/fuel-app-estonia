"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import BrandBadge from "@/components/brand/BrandBadge";
import FuelEditor from "@/components/FuelEditor";
import type { FuelType, Station, StationPrice } from "@/lib/types";
import { formatPrice, relativeTime, } from "@/lib/format";
import { formatDistance } from "@/lib/distance";
import { buildNavigateUrl } from "@/lib/navigateUrl";
import { useFlashConfirm } from "@/lib/useFlashConfirm";

const FUELS: {
  key: FuelType;
  label: string;
  badgeCls: string;
  priceCls: string;
}[] = [
  {
    key: "petrol_95",
    label: "95",
    badgeCls: "bg-emerald-600 text-white",
    priceCls: "text-emerald-700",
  },
  {
    key: "diesel",
    label: "D",
    badgeCls: "bg-zinc-800 text-white",
    priceCls: "text-zinc-900",
  },
];

export default function StationCard({
  station,
  distanceKm,
}: {
  station: Station;
  distanceKm?: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [expanded, setExpanded] = useState(false);
  const flash = useFlashConfirm();
  const hasAnyPrice = Object.keys(station.prices).length > 0;

  function openMaps() {
    const url = buildNavigateUrl({
      lat: station.lat,
      lng: station.lng,
      placeId: station.google_place_id,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function confirmAll() {
    if (flash.status !== "idle") return;
    flash.setLoading();
    const reqs: Promise<Response>[] = [];
    for (const { key } of FUELS) {
      const p = station.prices[key];
      if (!p) continue;
      reqs.push(
        fetch("/api/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            station_id: station.id,
            fuel_type: key,
            price: p.price,
            kind: "confirm",
          }),
        }),
      );
    }
    await Promise.all(reqs);
    flash.setDone();
    startTransition(() => router.refresh());
  }

  return (
    <article className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="p-3">
        <div className="flex items-center gap-3">
          <BrandBadge brand={station.brand} name={station.name} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-bold leading-tight text-zinc-900">
              {station.name}
            </h3>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-zinc-500">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              {station.address ? (
                <span className="truncate">{station.address}</span>
              ) : (
                <span className="italic text-zinc-400">Aadress puudub</span>
              )}
              {distanceKm != null ? (
                <span className="ml-1 inline-flex shrink-0 items-center rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                  {formatDistance(distanceKm)}
                </span>
              ) : null}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={openMaps}
              className="grid h-9 w-9 place-items-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
              aria-label="Navigeeri"
              title="Navigeeri"
            >
              <Navigation className="h-4 w-4" />
            </button>
            {hasAnyPrice ? (
              <>
                <button
                  type="button"
                  onClick={confirmAll}
                  disabled={flash.status !== "idle" || isPending}
                  className={`grid h-9 w-9 place-items-center rounded-lg border transition-colors disabled:opacity-90 ${
                    flash.status === "done"
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                      : flash.status === "loading"
                        ? "border-zinc-200 bg-white text-emerald-400"
                        : "border-zinc-200 bg-white text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                  }`}
                  aria-label={
                    flash.status === "done" ? "Kinnitatud" : "Kinnita hinnad"
                  }
                  title={
                    flash.status === "done" ? "Kinnitatud!" : "Kinnita hinnad"
                  }
                >
                  <Check className="h-4 w-4" strokeWidth={2.8} />
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded((e) => !e)}
                  className="grid h-9 w-9 place-items-center rounded-lg border border-zinc-200 bg-white text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
                  aria-label={expanded ? "Sulge" : "Muuda"}
                >
                  {expanded ? (
                    <X className="h-4 w-4" />
                  ) : (
                    <Pencil className="h-4 w-4" />
                  )}
                </button>
              </>
            ) : null}
          </div>
        </div>

        {hasAnyPrice ? (
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-zinc-100 pt-3">
            {FUELS.map(({ key, label, badgeCls, priceCls }) => (
              <FuelColumn
                key={key}
                label={label}
                badgeCls={badgeCls}
                priceCls={priceCls}
                price={station.prices[key]}
              />
            ))}
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 p-3">
            <span className="text-sm font-medium italic text-zinc-700">
              Pole veel infot
            </span>
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                expanded
                  ? "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100"
                  : "bg-emerald-600 text-white hover:bg-emerald-700"
              }`}
            >
              {expanded ? (
                <>
                  <X className="h-4 w-4" strokeWidth={2.4} />
                  Sulge
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" strokeWidth={2.4} />
                  Lisa hind
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {expanded ? (
        <div className="border-t border-zinc-200 bg-zinc-50/50 p-3">
          <div className="grid grid-cols-2 gap-3">
            {FUELS.map(({ key, label }) => (
              <FuelEditor
                key={key}
                stationId={station.id}
                fuelType={key}
                label={label}
                data={station.prices[key]}
              />
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}

function FuelColumn({
  label,
  badgeCls,
  priceCls,
  price,
}: {
  label: string;
  badgeCls: string;
  priceCls: string;
  price: StationPrice | undefined;
}) {
  return (
    <div className="flex flex-col items-start gap-1">
      <span
        className={`grid h-5 min-w-[1.6rem] place-items-center rounded text-[11px] font-bold ${badgeCls} ${price ? "" : "opacity-50"}`}
      >
        {label}
      </span>
      {price ? (
        <span className={`text-xl font-bold tabular-nums ${priceCls}`}>
          {formatPrice(price.price)}
        </span>
      ) : (
        <span className="text-base font-normal text-zinc-400">—</span>
      )}
      {price ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {relativeTime(price.last_updated)}
          </span>
          {price.confirmation_count > 0 ? (
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-emerald-600" />
              {price.confirmation_count} kinnitust
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

