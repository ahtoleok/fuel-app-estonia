import { supabaseAdmin } from "@/lib/supabase/server";
import AdminStationsList from "./AdminStationsList";
import type { FuelType } from "@/lib/types";
import type { AdminStationRow } from "./types";

export const dynamic = "force-dynamic";

async function load(): Promise<AdminStationRow[]> {
  const [stationsRes, adminRes, crowdRes] = await Promise.all([
    supabaseAdmin
      .from("stations")
      .select("id, name, brand, address, lat, lng")
      .order("name"),
    supabaseAdmin
      .from("admin_prices")
      .select("station_id, fuel_type, price, updated_at"),
    supabaseAdmin
      .from("current_prices")
      .select("station_id, fuel_type, price, confirmation_count, last_updated"),
  ]);

  const adminMap = new Map<
    string,
    Partial<Record<FuelType, { price: number; updated_at: string }>>
  >();
  for (const a of adminRes.data ?? []) {
    const m = adminMap.get(a.station_id) ?? {};
    m[a.fuel_type as FuelType] = {
      price: Number(a.price),
      updated_at: a.updated_at,
    };
    adminMap.set(a.station_id, m);
  }

  const crowdMap = new Map<
    string,
    Partial<
      Record<
        FuelType,
        { price: number; confirmation_count: number; last_updated: string }
      >
    >
  >();
  for (const c of crowdRes.data ?? []) {
    const m = crowdMap.get(c.station_id) ?? {};
    m[c.fuel_type as FuelType] = {
      price: Number(c.price),
      confirmation_count: c.confirmation_count,
      last_updated: c.last_updated,
    };
    crowdMap.set(c.station_id, m);
  }

  return (stationsRes.data ?? []).map((s) => ({
    ...s,
    admin: adminMap.get(s.id) ?? {},
    crowd: crowdMap.get(s.id) ?? {},
  }));
}

export default async function AdminStationsPage() {
  const rows = await load();
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-2xl font-bold text-zinc-900">Tanklad</h1>
        <p className="text-sm text-zinc-500">
          Halda tanklate andmeid ja seadista admini hindu. Kogukonna 2+
          kinnitusega hinnad alistavad admini hinna.
        </p>
      </header>
      <AdminStationsList rows={rows} />
    </div>
  );
}
