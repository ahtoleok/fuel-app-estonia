"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type LocationStatus =
  | "idle"
  | "requesting"
  | "granted"
  | "denied"
  | "unavailable";

type LocationState = {
  status: LocationStatus;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  request: () => void;
};

const noop = () => {};

const Ctx = createContext<LocationState>({
  status: "idle",
  lat: null,
  lng: null,
  accuracy: null,
  request: noop,
});

export function LocationProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<LocationStatus>("idle");
  const [coords, setCoords] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);

  const request = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unavailable");
      return;
    }
    setStatus("requesting");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setStatus("granted");
      },
      (err) => {
        // 1 = PERMISSION_DENIED, 2 = POSITION_UNAVAILABLE, 3 = TIMEOUT
        if (err.code === 1) setStatus("denied");
        else setStatus("unavailable");
      },
      { timeout: 10000, maximumAge: 60_000, enableHighAccuracy: false },
    );
  }, []);

  // On mount, ask the browser what the current geolocation permission is.
  // The Permissions API is the source of truth — no localStorage caching.
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unavailable");
      return;
    }
    if (!("permissions" in navigator)) return; // pre-iOS-16 Safari etc.

    let permObj: PermissionStatus | null = null;
    let listener: (() => void) | null = null;

    navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((result) => {
        permObj = result;
        const sync = () => {
          if (result.state === "granted") {
            // Browser already allows — fetch silently, no prompt.
            request();
          } else if (result.state === "denied") {
            setStatus("denied");
          } else {
            // "prompt" — stay idle. The user must click the button so the
            // permission dialog appears in response to their gesture.
            setStatus("idle");
          }
        };
        sync();
        listener = sync;
        result.addEventListener("change", sync);
      })
      .catch(() => {
        // Browser doesn't recognise "geolocation" as a PermissionName — keep
        // status idle so the click flow still works.
      });

    return () => {
      if (listener && permObj) permObj.removeEventListener("change", listener);
    };
  }, [request]);

  return (
    <Ctx.Provider
      value={{
        status,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        accuracy: coords?.accuracy ?? null,
        request,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useLocation() {
  return useContext(Ctx);
}
