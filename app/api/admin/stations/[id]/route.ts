import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { FuelType } from "@/lib/types";

const FUELS: FuelType[] = ["petrol_95", "diesel"];

type Body = {
  name?: string;
  brand?: string | null;
  address?: string | null;
  lat?: number;
  lng?: number;
  prices?: Partial<Record<FuelType, number | null>>;
};

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body) {
    return NextResponse.json({ error: "Vigane päring" }, { status: 400 });
  }

  const stationUpdate: Record<string, unknown> = {};
  if (body.name !== undefined) {
    const trimmed = String(body.name).trim().slice(0, 200);
    if (!trimmed) {
      return NextResponse.json(
        { error: "Nimi ei tohi olla tühi" },
        { status: 400 },
      );
    }
    stationUpdate.name = trimmed;
  }
  if (body.brand !== undefined) {
    const v = body.brand;
    stationUpdate.brand = v ? String(v).trim().slice(0, 100) || null : null;
  }
  if (body.address !== undefined) {
    const v = body.address;
    stationUpdate.address = v ? String(v).trim().slice(0, 300) || null : null;
  }
  if (body.lat !== undefined) {
    const lat = Number(body.lat);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      return NextResponse.json(
        { error: "Vigane laiuskraad (-90..90)" },
        { status: 400 },
      );
    }
    stationUpdate.lat = lat;
  }
  if (body.lng !== undefined) {
    const lng = Number(body.lng);
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      return NextResponse.json(
        { error: "Vigane pikkuskraad (-180..180)" },
        { status: 400 },
      );
    }
    stationUpdate.lng = lng;
  }

  if (Object.keys(stationUpdate).length > 0) {
    const { error } = await supabaseAdmin
      .from("stations")
      .update(stationUpdate)
      .eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  if (body.prices) {
    for (const fuel of FUELS) {
      if (!(fuel in body.prices)) continue;
      const v = body.prices[fuel];
      if (v === null) {
        const { error } = await supabaseAdmin
          .from("admin_prices")
          .delete()
          .eq("station_id", id)
          .eq("fuel_type", fuel);
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
      } else if (typeof v === "number") {
        if (!Number.isFinite(v) || v <= 0 || v >= 10) {
          return NextResponse.json(
            { error: `Vigane hind kütusel ${fuel}` },
            { status: 400 },
          );
        }
        const { error } = await supabaseAdmin.from("admin_prices").upsert({
          station_id: id,
          fuel_type: fuel,
          price: Number(v.toFixed(3)),
          updated_at: new Date().toISOString(),
        });
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
      }
    }
  }

  return NextResponse.json({ ok: true });
}
