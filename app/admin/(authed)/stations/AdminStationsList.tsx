"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search, ShieldCheck, User } from "lucide-react";
import BrandBadge from "@/components/brand/BrandBadge";
import { formatPrice } from "@/lib/format";
import type { AdminStationRow, AdminPriceEntry, CrowdPriceEntry } from "./types";
import type { FuelType } from "@/lib/types";

export default function AdminStationsList({
  rows,
}: {
  rows: AdminStationRow[];
}) {
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) =>
      [r.name, r.brand, r.address]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(s),
    );
  }, [rows, q]);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Otsi tanklat või tänavalt…"
          className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
        />
      </div>

      <p className="text-xs text-zinc-500">
        {filtered.length} / {rows.length} tanklat
      </p>

      <ul className="flex flex-col gap-2">
        {filtered.map((row) => (
          <li key={row.id}>
            <Link
              href={`/admin/stations/${row.id}`}
              className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3 transition-colors hover:bg-zinc-50"
            >
              <BrandBadge brand={row.brand} name={row.name} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-zinc-900">
                  {row.name}
                </div>
                <div className="truncate text-xs text-zinc-500">
                  {row.address ?? (
                    <span className="italic text-zinc-400">Aadress puudub</span>
                  )}
                </div>
              </div>
              <div className="hidden flex-col items-end gap-0.5 text-xs sm:flex">
                <PriceLine
                  label="95"
                  fuel="petrol_95"
                  admin={row.admin.petrol_95}
                  crowd={row.crowd.petrol_95}
                />
                <PriceLine
                  label="D"
                  fuel="diesel"
                  admin={row.admin.diesel}
                  crowd={row.crowd.diesel}
                />
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
            </Link>
          </li>
        ))}
        {filtered.length === 0 ? (
          <li className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-center text-sm text-zinc-500">
            Tanklaid ei leitud.
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function PriceLine({
  label,
  fuel,
  admin,
  crowd,
}: {
  label: string;
  fuel: FuelType;
  admin: AdminPriceEntry | undefined;
  crowd: CrowdPriceEntry | undefined;
}) {
  const isCrowdConsensus = !!crowd && crowd.confirmation_count >= 2;
  const showing = isCrowdConsensus ? crowd : admin ?? crowd;
  const source: "crowd" | "admin" | null = isCrowdConsensus
    ? "crowd"
    : admin
      ? "admin"
      : crowd
        ? "crowd"
        : null;
  const badgeCls =
    fuel === "petrol_95" ? "bg-emerald-600 text-white" : "bg-zinc-800 text-white";

  return (
    <div className="flex items-center gap-1.5">
      <span
        className={`grid h-4 min-w-[1.4rem] place-items-center rounded text-[10px] font-bold ${badgeCls}`}
      >
        {label}
      </span>
      {showing ? (
        <>
          <span className="font-semibold tabular-nums text-zinc-900">
            {formatPrice(showing.price)}
          </span>
          <span
            className={`inline-flex items-center gap-0.5 rounded px-1 text-[9px] font-bold uppercase tracking-wide ${
              source === "admin"
                ? "bg-amber-100 text-amber-800"
                : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {source === "admin" ? (
              <ShieldCheck className="h-2.5 w-2.5" />
            ) : (
              <User className="h-2.5 w-2.5" />
            )}
            {source === "admin" ? "Admin" : "Kogukond"}
          </span>
        </>
      ) : (
        <span className="text-zinc-400">—</span>
      )}
    </div>
  );
}
