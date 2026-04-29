import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrSetClientId } from "@/lib/clientId";
import type { FuelType, SubmissionKind } from "@/lib/types";

const FUEL_TYPES: FuelType[] = ["petrol_95", "diesel"];
const KINDS: SubmissionKind[] = ["confirm", "update"];

type Body = {
  station_id?: string;
  fuel_type?: string;
  price?: number;
  kind?: string;
};

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body) {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  const { station_id, fuel_type, price, kind } = body;

  if (!station_id || typeof station_id !== "string") {
    return NextResponse.json({ error: "station_id required" }, { status: 400 });
  }
  if (!FUEL_TYPES.includes(fuel_type as FuelType)) {
    return NextResponse.json(
      { error: "fuel_type must be 'petrol_95' or 'diesel'" },
      { status: 400 },
    );
  }
  if (!KINDS.includes(kind as SubmissionKind)) {
    return NextResponse.json(
      { error: "kind must be 'confirm' or 'update'" },
      { status: 400 },
    );
  }
  if (typeof price !== "number" || price <= 0 || price >= 10) {
    return NextResponse.json(
      { error: "price must be a number > 0 and < 10" },
      { status: 400 },
    );
  }

  const clientId = await getOrSetClientId();

  const { error } = await supabaseAdmin.from("submissions").insert({
    station_id,
    fuel_type,
    price: Number(price.toFixed(3)),
    kind,
    client_id: clientId,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
