"use client";

import { Loader2, MapPin, MapPinOff } from "lucide-react";
import { useLocation } from "@/lib/location/LocationContext";

export default function LocationPrompt() {
  const { status, request } = useLocation();

  // Only hide once we actually have a position. For denied / idle /
  // unavailable we keep showing the button so the user can retry or
  // see why their location isn't being used.
  if (status === "granted") return null;

  if (status === "unavailable") {
    return (
      <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm font-medium text-zinc-500">
        <MapPinOff className="h-4 w-4" />
        Asukoht pole sinu brauseris saadaval
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={request}
      disabled={status === "requesting"}
      className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors disabled:opacity-70 ${
        status === "denied"
          ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
          : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
      }`}
    >
      {status === "requesting" ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Otsin asukohta…
        </>
      ) : status === "denied" ? (
        <>
          <MapPinOff className="h-4 w-4" />
          Asukoht keelatud — proovi uuesti või luba brauseri seadetes
        </>
      ) : (
        <>
          <MapPin className="h-4 w-4" />
          Luba asukoht — näita kõige lähemaid tanklaid
        </>
      )}
    </button>
  );
}
