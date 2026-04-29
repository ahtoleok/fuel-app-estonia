"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import { Navigation } from "lucide-react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import type { Station } from "@/lib/types";
import { useLocation } from "@/lib/location/LocationContext";
import { haversineKm, formatDistance } from "@/lib/distance";
import { pickCheapest } from "@/lib/cheapest";
import {
  getBrandHex,
  getBrandInitial,
  getBrandLogoSrc,
} from "@/lib/brandColors";
import { formatPrice, relativeTime } from "@/lib/format";
import { buildNavigateUrl } from "@/lib/navigateUrl";

const TALLINN_CENTER: [number, number] = [59.437, 24.7536];

function buildStationIcon(
  brand: string | null,
  name: string,
  isCheapest: boolean,
): L.DivIcon {
  const ring = isCheapest
    ? "box-shadow:0 0 0 3px #10b981,0 0 0 5px white;"
    : "box-shadow:0 0 0 2px white;";

  const logo = getBrandLogoSrc(brand, name);
  if (logo) {
    return L.divIcon({
      className: "kh-marker",
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -16],
      html: `<div style="width:32px;height:32px;border-radius:50%;background:white;border:1px solid #e4e4e7;display:grid;place-items:center;overflow:hidden;${ring}"><img src="${logo}" alt="" style="width:24px;height:24px;object-fit:contain"/></div>`,
    });
  }

  // Fallback for brands we don't have a logo for: coloured circle + letter.
  const { bg, text } = getBrandHex(brand, name);
  const initial = getBrandInitial(brand, name);
  return L.divIcon({
    className: "kh-marker",
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
    html: `<div style="width:32px;height:32px;border-radius:50%;background:${bg};color:${text};font-weight:700;font-size:13px;display:grid;place-items:center;font-family:system-ui,sans-serif;${ring}">${initial}</div>`,
  });
}

function buildUserIcon(): L.DivIcon {
  return L.divIcon({
    className: "kh-user-marker",
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    html: `<div style="width:16px;height:16px;border-radius:50%;background:#3b82f6;box-shadow:0 0 0 3px white,0 0 0 4px #3b82f6;"></div>`,
  });
}

function MapAutoCenter({
  lat,
  lng,
}: {
  lat: number | null;
  lng: number | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (lat != null && lng != null) {
      map.setView([lat, lng], Math.max(map.getZoom(), 13), { animate: true });
    }
  }, [lat, lng, map]);
  return null;
}

/** Forces Leaflet to re-measure after mount + window resizes. Without this
 * the container reports 0 height when the map initialises and the tile
 * canvas stays blank until the user pans/zooms. */
function MapResizeFix() {
  const map = useMap();
  useEffect(() => {
    const fire = () => map.invalidateSize();
    const t1 = setTimeout(fire, 100);
    const t2 = setTimeout(fire, 500);
    window.addEventListener("resize", fire);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", fire);
    };
  }, [map]);
  return null;
}

export default function StationMap({ stations }: { stations: Station[] }) {
  const loc = useLocation();
  const userIcon = useMemo(() => buildUserIcon(), []);

  const cheapestId = useMemo(() => {
    if (loc.status !== "granted" || loc.lat == null || loc.lng == null) {
      return null;
    }
    return (
      pickCheapest(stations, "petrol_95", { lat: loc.lat, lng: loc.lng })
        ?.station.id ?? null
    );
  }, [stations, loc.status, loc.lat, loc.lng]);

  const userPos: [number, number] | null =
    loc.status === "granted" && loc.lat != null && loc.lng != null
      ? [loc.lat, loc.lng]
      : null;

  return (
    <MapContainer
      center={userPos ?? TALLINN_CENTER}
      zoom={userPos ? 13 : 11}
      scrollWheelZoom
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <MapResizeFix />

      {stations.map((s) => {
        const isCheapest = s.id === cheapestId;
        const distance =
          userPos != null
            ? haversineKm(userPos[0], userPos[1], s.lat, s.lng)
            : null;
        return (
          <Marker
            key={s.id}
            position={[s.lat, s.lng]}
            icon={buildStationIcon(s.brand, s.name, isCheapest)}
          >
            <Popup>
              <div className="min-w-[200px] font-sans">
                <div className="text-sm font-bold text-zinc-900">{s.name}</div>
                {s.address ? (
                  <div className="text-[11px] text-zinc-500">{s.address}</div>
                ) : null}
                {distance != null ? (
                  <div className="mt-0.5 inline-block rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    {formatDistance(distance)} kaugusel
                  </div>
                ) : null}
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <PricePill
                    label="95"
                    bg="bg-emerald-600"
                    price={s.prices.petrol_95}
                  />
                  <PricePill
                    label="D"
                    bg="bg-zinc-800"
                    price={s.prices.diesel}
                  />
                </div>
                {isCheapest ? (
                  <div className="mt-2 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    ★ Parim valik sulle
                  </div>
                ) : null}
                <a
                  href={buildNavigateUrl({
                    lat: s.lat,
                    lng: s.lng,
                    placeId: s.google_place_id,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "white" }}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold no-underline transition-colors hover:bg-emerald-700"
                >
                  <Navigation className="h-3 w-3" />
                  Navigeeri
                </a>
              </div>
            </Popup>
          </Marker>
        );
      })}

      {userPos ? (
        <>
          <Marker position={userPos} icon={userIcon} />
          <MapAutoCenter lat={userPos[0]} lng={userPos[1]} />
        </>
      ) : null}
    </MapContainer>
  );
}

function PricePill({
  label,
  bg,
  price,
}: {
  label: string;
  bg: string;
  price: { price: number; last_updated: string; confirmation_count: number } | undefined;
}) {
  return (
    <div className="rounded bg-zinc-50 p-1.5">
      <div className="flex items-center gap-1">
        <span
          className={`grid h-4 min-w-[1.25rem] place-items-center rounded text-[9px] font-bold text-white ${bg}`}
        >
          {label}
        </span>
        <span className="text-xs font-bold tabular-nums">
          {price ? formatPrice(price.price) : <span className="text-zinc-400">—</span>}
        </span>
      </div>
      {price ? (
        <div className="mt-0.5 text-[9px] text-zinc-500">
          {relativeTime(price.last_updated)}
        </div>
      ) : null}
    </div>
  );
}
