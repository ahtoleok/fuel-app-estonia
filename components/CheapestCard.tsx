"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  Fuel,
  Navigation,
  Pencil,
  ShieldCheck,
  X,
} from "lucide-react";
import type { Station, StationPrice } from "@/lib/types";
import { formatPrice, relativeTime } from "@/lib/format";
import { buildNavigateUrl } from "@/lib/navigateUrl";
import { useFlashConfirm } from "@/lib/useFlashConfirm";
import { useLocation } from "@/lib/location/LocationContext";
import { formatDistance } from "@/lib/distance";
import { pickCheapest, NEARBY_LABEL_KM } from "@/lib/cheapest";
import FuelEditor from "@/components/FuelEditor";

export default function CheapestCard({ stations }: { stations: Station[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const flash = useFlashConfirm();
  const [expanded, setExpanded] = useState(false);
  const loc = useLocation();
  const userLoc =
    loc.status === "granted" && loc.lat != null && loc.lng != null
      ? { lat: loc.lat, lng: loc.lng }
      : null;

  const pick = pickCheapest(stations, "petrol_95", userLoc);

  if (!pick) {
    return (
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
          Odavaim sinu lähedal
        </p>
        <p className="mt-2 text-base text-zinc-700">
          Ühtegi kinnitatud hinda veel ei ole — ole esimene, kes sisestab.
        </p>
      </section>
    );
  }

  const { station, distance: winnerDistance } = pick;
  const isNearby =
    winnerDistance != null && winnerDistance <= NEARBY_LABEL_KM;
  const p95 = station.prices.petrol_95;
  const pDiesel = station.prices.diesel;

  const timestamps = [p95?.last_updated, pDiesel?.last_updated].filter(
    Boolean,
  ) as string[];
  const newest = timestamps.length
    ? timestamps.reduce((a, b) => (a > b ? a : b))
    : null;
  const totalCount =
    (p95?.confirmation_count ?? 0) + (pDiesel?.confirmation_count ?? 0);

  async function confirmBoth() {
    if (flash.status !== "idle") return;
    flash.setLoading();
    const reqs: Promise<Response>[] = [];
    if (p95) reqs.push(submit(station.id, "petrol_95", p95.price));
    if (pDiesel) reqs.push(submit(station.id, "diesel", pDiesel.price));
    await Promise.all(reqs);
    flash.setDone();
    startTransition(() => router.refresh());
  }

  function openMaps() {
    const url = buildNavigateUrl({
      lat: station.lat,
      lng: station.lng,
      placeId: station.google_place_id,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            {isNearby ? "Odavaim sinu lähedal" : "Odavaim Tallinnas"}
          </p>
          <h2 className="mt-1 text-2xl font-bold leading-tight text-zinc-900">
            {station.name}
          </h2>
          <p className="mt-0.5 text-sm text-zinc-500">
            {station.address ?? (
              <span className="italic text-zinc-400">Aadress puudub</span>
            )}
            {winnerDistance != null ? (
              <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                {formatDistance(winnerDistance)}
              </span>
            ) : null}
          </p>
        </div>
        <span
          className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"
          aria-hidden
        >
          <Fuel className="h-7 w-7" strokeWidth={2.2} />
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <FuelBox kind="petrol_95" price={p95} />
        <FuelBox kind="diesel" price={pDiesel} />
      </div>

      {newest ? (
        <div className="mt-3 flex items-center gap-3 text-xs text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {relativeTime(newest)}
          </span>
          {totalCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              {totalCount} kinnitust
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={openMaps}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
        >
          <Navigation className="h-4 w-4" />
          Navigeeri
        </button>
        <button
          type="button"
          onClick={confirmBoth}
          disabled={flash.status !== "idle" || isPending}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-90 ${
            flash.status === "done"
              ? "bg-emerald-700"
              : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          <Check className="h-4 w-4" />
          {flash.status === "loading"
            ? "Saadan…"
            : flash.status === "done"
              ? "Kinnitatud!"
              : "Õige hind"}
        </button>
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="grid h-auto w-11 shrink-0 place-items-center rounded-xl border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
          aria-label={expanded ? "Sulge muutmine" : "Muuda hindu"}
          title={expanded ? "Sulge" : "Muuda hindu"}
        >
          {expanded ? (
            <X className="h-4 w-4" />
          ) : (
            <Pencil className="h-4 w-4" />
          )}
        </button>
      </div>

      {expanded ? (
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-emerald-200/60 pt-3">
          <FuelEditor
            stationId={station.id}
            fuelType="petrol_95"
            label="95"
            data={p95}
          />
          <FuelEditor
            stationId={station.id}
            fuelType="diesel"
            label="D"
            data={pDiesel}
          />
        </div>
      ) : null}
    </section>
  );
}

function submit(stationId: string, fuel: "petrol_95" | "diesel", price: number) {
  return fetch("/api/submissions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      station_id: stationId,
      fuel_type: fuel,
      price,
      kind: "confirm",
    }),
  });
}

function FuelBox({
  kind,
  price,
}: {
  kind: "petrol_95" | "diesel";
  price: StationPrice | undefined;
}) {
  const isPetrol = kind === "petrol_95";
  const badgeCls = isPetrol
    ? "bg-emerald-600 text-white"
    : "bg-zinc-800 text-white";
  const label = isPetrol ? "95" : "D";
  return (
    <div className="flex items-center gap-3 rounded-xl border border-zinc-100 bg-zinc-50 p-3">
      <span
        className={`grid h-10 w-10 place-items-center rounded-lg text-base font-bold ${badgeCls}`}
      >
        {label}
      </span>
      <span className="text-2xl font-bold tabular-nums text-zinc-900">
        {price != null ? (
          formatPrice(price.price)
        ) : (
          <span className="text-base font-normal text-zinc-400">—</span>
        )}
      </span>
    </div>
  );
}
