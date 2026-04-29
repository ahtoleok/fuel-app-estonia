import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { FuelType } from "@/lib/types";
import EditStationForm from "./EditStationForm";

export const dynamic = "force-dynamic";

export default async function EditStationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [stationRes, adminRes, crowdRes] = await Promise.all([
    supabaseAdmin
      .from("stations")
      .select("id, name, brand, address, lat, lng")
      .eq("id", id)
      .single(),
    supabaseAdmin
      .from("admin_prices")
      .select("fuel_type, price, updated_at")
      .eq("station_id", id),
    supabaseAdmin
      .from("current_prices")
      .select("fuel_type, price, confirmation_count, last_updated")
      .eq("station_id", id),
  ]);

  if (!stationRes.data) return notFound();

  const adminPrices: Partial<Record<FuelType, number>> = {};
  for (const p of adminRes.data ?? []) {
    adminPrices[p.fuel_type as FuelType] = Number(p.price);
  }

  const crowdPrices: Partial<
    Record<FuelType, { price: number; count: number; updated: string }>
  > = {};
  for (const p of crowdRes.data ?? []) {
    crowdPrices[p.fuel_type as FuelType] = {
      price: Number(p.price),
      count: p.confirmation_count,
      updated: p.last_updated,
    };
  }

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/admin/stations"
        className="inline-flex w-fit items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Tagasi tanklate juurde
      </Link>
      <header>
        <h1 className="text-2xl font-bold text-zinc-900">
          {stationRes.data.name}
        </h1>
        <p className="text-xs text-zinc-500">
          ID: <code>{stationRes.data.id}</code>
        </p>
      </header>
      <EditStationForm
        station={stationRes.data}
        adminPrices={adminPrices}
        crowdPrices={crowdPrices}
      />
    </div>
  );
}
