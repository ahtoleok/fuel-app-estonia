/**
 * Builds a Google Maps directions URL.
 *
 * If we have the Google Place ID, we anchor the destination to the
 * exact business pin (drops you on the correct gas station even if
 * coords are slightly off). Otherwise we fall back to lat/lng only.
 */
export function buildNavigateUrl({
  lat,
  lng,
  placeId,
}: {
  lat: number;
  lng: number;
  placeId?: string | null;
}): string {
  const base = "https://www.google.com/maps/dir/?api=1";
  const dest = `&destination=${lat},${lng}`;
  const place = placeId ? `&destination_place_id=${placeId}` : "";
  return `${base}${dest}${place}`;
}
