import { supabaseAdmin } from "@/lib/supabase/server";
import type { FuelType, Station, StationPrice } from "@/lib/types";

const FUELS: FuelType[] = ["petrol_95", "diesel"];

/**
 * Loads stations and merges prices with this precedence per (station, fuel):
 *   1. Crowd consensus (>=2 matching submissions in last 6h)
 *   2. Admin override
 *   3. Crowd single first-fill submission
 *
 * The crowd can therefore overrule an admin override, but only when 2+
 * users agree on a different price within the rolling 6h window.
 *
 * Admin overrides surface with confirmation_count = 0 — the UI hides
 * the count line when it's zero.
 */
export async function loadStationsWithMergedPrices(): Promise<Station[]> {
  const [stationsRes, crowdRes, adminRes] = await Promise.all([
    supabaseAdmin
      .from("stations")
      .select("id, name, brand, address, lat, lng, google_place_id")
      .order("name"),
    supabaseAdmin
      .from("current_prices")
      .select(
        "station_id, fuel_type, price, confirmation_count, last_updated, is_recent_consensus",
      ),
    supabaseAdmin
      .from("admin_prices")
      .select("station_id, fuel_type, price, updated_at"),
  ]);

  type CrowdRow = {
    price: number;
    confirmation_count: number;
    last_updated: string;
    is_recent_consensus: boolean;
  };
  type AdminRow = { price: number; updated_at: string };

  const crowdMap = new Map<string, Partial<Record<FuelType, CrowdRow>>>();
  for (const c of crowdRes.data ?? []) {
    const m = crowdMap.get(c.station_id) ?? {};
    m[c.fuel_type as FuelType] = {
      price: Number(c.price),
      confirmation_count: c.confirmation_count,
      last_updated: c.last_updated,
      is_recent_consensus: c.is_recent_consensus ?? false,
    };
    crowdMap.set(c.station_id, m);
  }

  const adminMap = new Map<string, Partial<Record<FuelType, AdminRow>>>();
  for (const a of adminRes.data ?? []) {
    const m = adminMap.get(a.station_id) ?? {};
    m[a.fuel_type as FuelType] = {
      price: Number(a.price),
      updated_at: a.updated_at,
    };
    adminMap.set(a.station_id, m);
  }

  return (stationsRes.data ?? []).map((s) => {
    const crowd = crowdMap.get(s.id) ?? {};
    const admin = adminMap.get(s.id) ?? {};
    const prices: Partial<Record<FuelType, StationPrice>> = {};

    for (const fuel of FUELS) {
      const c = crowd[fuel];
      const a = admin[fuel];

      // 1) Fresh crowd consensus (>=2 in last 6h) — beats admin override
      if (c && c.is_recent_consensus) {
        prices[fuel] = {
          price: c.price,
          confirmation_count: c.confirmation_count,
          last_updated: c.last_updated,
        };
      }
      // 2) Admin override — beats stale crowd consensus and single first-fill
      else if (a) {
        prices[fuel] = {
          price: a.price,
          confirmation_count: 0,
          last_updated: a.updated_at,
        };
      }
      // 3) Stale crowd data (>=2 historical OR single first-fill)
      else if (c) {
        prices[fuel] = {
          price: c.price,
          confirmation_count: c.confirmation_count,
          last_updated: c.last_updated,
        };
      }
    }

    return { ...s, prices };
  });
}
