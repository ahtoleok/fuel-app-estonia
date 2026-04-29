import type { FuelType } from "@/lib/types";

export type AdminPriceEntry = {
  price: number;
  updated_at: string;
};

export type CrowdPriceEntry = {
  price: number;
  confirmation_count: number;
  last_updated: string;
};

export type AdminStationRow = {
  id: string;
  name: string;
  brand: string | null;
  address: string | null;
  lat: number;
  lng: number;
  admin: Partial<Record<FuelType, AdminPriceEntry>>;
  crowd: Partial<Record<FuelType, CrowdPriceEntry>>;
};
