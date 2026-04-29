"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { FuelType, StationPrice } from "@/lib/types";
import { formatPrice, relativeTime } from "@/lib/format";
import { useFlashConfirm } from "@/lib/useFlashConfirm";

export default function FuelEditor({
  stationId,
  fuelType,
  label,
  data,
}: {
  stationId: string;
  fuelType: FuelType;
  label: string;
  data: StationPrice | undefined;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(data ? data.price.toFixed(3) : "");
  const [error, setError] = useState<string | null>(null);
  const flashConfirm = useFlashConfirm();
  const [updating, setUpdating] = useState(false);
  const busy =
    flashConfirm.status !== "idle" || updating || isPending;

  async function submit(kind: "confirm" | "update", price: number) {
    setError(null);
    const res = await fetch("/api/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        station_id: stationId,
        fuel_type: fuelType,
        price,
        kind,
      }),
    });
    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      setError(j.error ?? "Salvestamine ebaõnnestus");
      return false;
    }
    return true;
  }

  async function onConfirm() {
    if (!data || busy) return;
    flashConfirm.setLoading();
    const ok = await submit("confirm", data.price);
    if (!ok) {
      flashConfirm.reset();
      return;
    }
    flashConfirm.setDone();
    startTransition(() => router.refresh());
  }

  async function onUpdate() {
    if (busy) return;
    const price = Number(draft.replace(",", "."));
    if (!Number.isFinite(price) || price <= 0 || price >= 10) {
      setError("Sisesta hind kujul 1,789");
      return;
    }
    setUpdating(true);
    const ok = await submit("update", price);
    setUpdating(false);
    if (!ok) return;
    setEditing(false);
    startTransition(() => router.refresh());
  }

  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-zinc-200">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-700">
          {label === "D" ? "Diisel" : `${label} bensiin`}
        </span>
        {data ? (
          <span className="text-xs text-zinc-500">
            {data.confirmation_count > 0 ? `${data.confirmation_count}× · ` : ""}
            {relativeTime(data.last_updated)}
          </span>
        ) : null}
      </div>

      {data ? (
        <div className="mt-1 text-xl font-bold tabular-nums text-zinc-900">
          {formatPrice(data.price)}
        </div>
      ) : (
        <div className="mt-1 flex min-h-[1.75rem] items-center text-sm italic text-zinc-600">
          Ole esimene
        </div>
      )}

      {editing ? (
        <div className="mt-2 flex gap-1.5">
          <input
            type="text"
            inputMode="decimal"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="1,789"
            className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
            disabled={busy}
          />
          <button
            type="button"
            onClick={onUpdate}
            disabled={busy}
            className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {updating ? "Saadan…" : "Saada"}
          </button>
        </div>
      ) : (
        <div className="mt-2 flex gap-1.5">
          {data ? (
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className={`flex-1 rounded-md px-2 py-1 text-[11px] font-semibold text-white transition-colors disabled:opacity-90 ${
                flashConfirm.status === "done"
                  ? "bg-emerald-600"
                  : "bg-zinc-900 hover:bg-zinc-700"
              }`}
            >
              {flashConfirm.status === "loading"
                ? "Saadan…"
                : flashConfirm.status === "done"
                  ? "✓ Kinnitatud!"
                  : "✔ Kinnita"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setEditing(true)}
            disabled={busy}
            className="flex-1 rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
          >
            ✏️ Muuda
          </button>
        </div>
      )}

      {error ? (
        <p className="mt-1 text-[11px] text-red-600">{error}</p>
      ) : null}
    </div>
  );
}
