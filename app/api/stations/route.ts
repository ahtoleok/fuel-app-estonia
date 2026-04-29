import { NextResponse } from "next/server";
import { loadStationsWithMergedPrices } from "@/lib/priceMerge";

export const dynamic = "force-dynamic";

export async function GET() {
  const stations = await loadStationsWithMergedPrices();
  return NextResponse.json({ stations });
}
