"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save, ShieldCheck, Trash2, Users } from "lucide-react";
import type { FuelType } from "@/lib/types";

type Station = {
  id: string;
  name: string;
  brand: string | null;
  address: string | null;
  lat: number;
  lng: number;
};

type CrowdPrice = { price: number; count: number; updated: string };

type Props = {
  station: Station;
  adminPrices: Partial<Record<FuelType, number>>;
  crowdPrices: Partial<Record<FuelType, CrowdPrice>>;
};

const FUEL_LABELS: Record<FuelType, string> = {
  petrol_95: "95 bensiin",
  diesel: "Diisel",
};

export default function EditStationForm({
  station,
  adminPrices,
  crowdPrices,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState(station.name);
  const [brand, setBrand] = useState(station.brand ?? "");
  const [address, setAddress] = useState(station.address ?? "");
  const [lat, setLat] = useState(String(station.lat));
  const [lng, setLng] = useState(String(station.lng));

  const [price95, setPrice95] = useState(
    adminPrices.petrol_95 != null ? adminPrices.petrol_95.toFixed(3) : "",
  );
  const [priceD, setPriceD] = useState(
    adminPrices.diesel != null ? adminPrices.diesel.toFixed(3) : "",
  );

  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);

  function parsePrice(v: string): number | null {
    const trimmed = v.trim();
    if (!trimmed) return null;
    return Number(trimmed.replace(",", "."));
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    setError(null);

    const latNum = Number(lat.replace(",", "."));
    const lngNum = Number(lng.replace(",", "."));

    const prices: Record<string, number | null> = {};
    if (price95.trim() === "") {
      prices.petrol_95 = null;
    } else {
      const p = parsePrice(price95);
      if (p == null || !Number.isFinite(p) || p <= 0 || p >= 10) {
        setError("Vigane 95 hind (1,000 ja 9,999 vahel)");
        setStatus("error");
        return;
      }
      prices.petrol_95 = p;
    }
    if (priceD.trim() === "") {
      prices.diesel = null;
    } else {
      const p = parsePrice(priceD);
      if (p == null || !Number.isFinite(p) || p <= 0 || p >= 10) {
        setError("Vigane diisli hind (1,000 ja 9,999 vahel)");
        setStatus("error");
        return;
      }
      prices.diesel = p;
    }

    const res = await fetch(`/api/admin/stations/${station.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        brand: brand.trim() || null,
        address: address.trim() || null,
        lat: latNum,
        lng: lngNum,
        prices,
      }),
    });

    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      setError(j.error ?? "Salvestamine ebaõnnestus");
      setStatus("error");
      return;
    }

    setStatus("saved");
    startTransition(() => router.refresh());
    setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <form onSubmit={onSave} className="flex flex-col gap-4">
      {/* Station info */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="text-sm font-bold text-zinc-900">Tankla andmed</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Nimi" required>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="input"
            />
          </Field>
          <Field label="Bränd">
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="input"
              placeholder="(puudub)"
            />
          </Field>
          <Field label="Aadress" className="sm:col-span-2">
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="input"
              placeholder="(puudub)"
            />
          </Field>
          <Field label="Laiuskraad">
            <input
              type="text"
              inputMode="decimal"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              required
              className="input"
            />
          </Field>
          <Field label="Pikkuskraad">
            <input
              type="text"
              inputMode="decimal"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              required
              className="input"
            />
          </Field>
        </div>
      </section>

      {/* Price overrides */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="text-sm font-bold text-zinc-900">Admini hinnad</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Jäta tühjaks, et kasutada kogukonna hindu. Kui kogukond saavutab
          enamasti teise hinna (≥2 kinnitust 6h jooksul), ülesvõtab see
          admini hinna automaatselt.
        </p>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <PriceField
            label="95 bensiini admini hind"
            badge="95"
            badgeCls="bg-emerald-600 text-white"
            value={price95}
            onChange={setPrice95}
            crowd={crowdPrices.petrol_95}
          />
          <PriceField
            label="Diisli admini hind"
            badge="D"
            badgeCls="bg-zinc-800 text-white"
            value={priceD}
            onChange={setPriceD}
            crowd={crowdPrices.diesel}
          />
        </div>
      </section>

      {/* Save bar */}
      <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <button
          type="submit"
          disabled={status === "saving" || isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {status === "saving" ? "Salvestan…" : "Salvesta"}
        </button>
        {status === "saved" ? (
          <span className="text-xs font-medium text-emerald-700">
            ✓ Salvestatud
          </span>
        ) : null}
        {status === "error" && error ? (
          <span className="text-xs text-red-600">{error}</span>
        ) : null}
      </div>

      <style>{`
        .input {
          width: 100%;
          border-radius: 0.5rem;
          border: 1px solid rgb(228 228 231);
          background: white;
          padding: 0.5rem 0.625rem;
          font-size: 0.875rem;
          outline: none;
        }
        .input:focus {
          border-color: rgb(16 185 129);
          box-shadow: 0 0 0 3px rgb(16 185 129 / 0.15);
        }
      `}</style>
    </form>
  );
}

function Field({
  label,
  required,
  className = "",
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-zinc-700">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>
      {children}
    </label>
  );
}

function PriceField({
  label,
  badge,
  badgeCls,
  value,
  onChange,
  crowd,
}: {
  label: string;
  badge: string;
  badgeCls: string;
  value: string;
  onChange: (v: string) => void;
  crowd: CrowdPrice | undefined;
}) {
  const isConsensus = !!crowd && crowd.count >= 2;
  return (
    <div>
      <span className="mb-1 inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
        <span
          className={`grid h-4 min-w-[1.5rem] place-items-center rounded text-[10px] font-bold ${badgeCls}`}
        >
          {badge}
        </span>
        {label}
      </span>
      <div className="flex items-center gap-2">
        <input
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="(tühi → kogukonna hind)"
          className="input"
        />
        {value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            className="grid h-9 w-9 place-items-center rounded-lg border border-zinc-200 text-zinc-500 hover:bg-zinc-50 hover:text-red-600"
            title="Tühjenda admini hind"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      {crowd ? (
        <p
          className={`mt-1 inline-flex items-center gap-1 text-[10px] font-medium ${isConsensus ? "text-emerald-700" : "text-amber-700"}`}
        >
          {isConsensus ? (
            <Users className="h-3 w-3" />
          ) : (
            <ShieldCheck className="h-3 w-3" />
          )}
          Kogukond: {crowd.price.toFixed(3)} € · {crowd.count}× kinnitust
          {isConsensus ? " (alistab admini hinna)" : ""}
        </p>
      ) : null}
    </div>
  );
}
