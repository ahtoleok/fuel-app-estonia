import { haversineKm } from "./distance";
import type { FuelType, Station } from "./types";

/**
 * "Effective price per litre" weight: how much extra €/L a user is willing
 * to pay per km to avoid the detour. Used to rank stations by
 *   score = price_per_litre + K × distance_km
 *
 * Calibration:
 *   - Typical refill ~30L → €0.01/L cheaper saves ~€0.30.
 *   - Round-trip fuel cost is ~€0.015 per extra km.
 *   - The purely rational k ≈ 0.001 €/L per km.
 *   - We bump to 0.003 to also weigh in time + convenience: small price
 *     wins shouldn't drag the user across town to save €0.30.
 *
 * At K=0.003, a station 5 km farther needs to be €0.015/L cheaper to win.
 */
const K = 0.003;

/** Distance threshold used only for the eyebrow label
 * ("Odavaim sinu lähedal" vs "Odavaim Tallinnas"). The winner pick itself
 * is unbounded — weighting handles absurd-distance candidates naturally. */
export const NEARBY_LABEL_KM = 5;

export type CheapestPick = {
  station: Station;
  distance: number | null;
} | null;

/**
 * Picks the station with the lowest effective cost — price per litre plus
 * a distance penalty. Falls back to lowest raw price when the user hasn't
 * shared their location. Stations without a price for `fuel` are skipped.
 * Returns null if no station has a price for that fuel.
 */
export function pickCheapest(
  stations: Station[],
  fuel: FuelType,
  userLoc: { lat: number; lng: number } | null,
): CheapestPick {
  let bestStation: Station | null = null;
  let bestDistance: number | null = null;
  let bestScore = Infinity;
  for (const s of stations) {
    const p = s.prices[fuel];
    if (!p) continue;
    const distance = userLoc
      ? haversineKm(userLoc.lat, userLoc.lng, s.lat, s.lng)
      : null;
    const score = distance == null ? p.price : p.price + K * distance;
    if (score < bestScore) {
      bestScore = score;
      bestStation = s;
      bestDistance = distance;
    }
  }
  return bestStation ? { station: bestStation, distance: bestDistance } : null;
}
