export type FuelType = "petrol_95" | "diesel";
export type SubmissionKind = "confirm" | "update";

export type StationPrice = {
  price: number;
  confirmation_count: number;
  last_updated: string;
};

export type Station = {
  id: string;
  name: string;
  brand: string | null;
  address: string | null;
  lat: number;
  lng: number;
  google_place_id?: string | null;
  prices: Partial<Record<FuelType, StationPrice>>;
};
