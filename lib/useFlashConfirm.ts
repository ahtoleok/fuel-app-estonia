"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type FlashStatus = "idle" | "loading" | "done";

/**
 * Tiny state machine for "click button → loading → success → reset".
 *
 * - `setLoading()` while the request is in flight
 * - `setDone()` after a successful response → button shows the success
 *   state for `doneDurationMs` and then auto-resets to idle
 * - `reset()` to bail back to idle (e.g., after an error)
 *
 * The button should be `disabled` whenever status !== "idle" so the user
 * can't fire the same action repeatedly within the success window.
 */
export function useFlashConfirm(doneDurationMs = 8000) {
  const [status, setStatus] = useState<FlashStatus>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const setLoading = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setStatus("loading");
  }, []);

  const setDone = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setStatus("done");
    timerRef.current = setTimeout(() => setStatus("idle"), doneDurationMs);
  }, [doneDurationMs]);

  const reset = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setStatus("idle");
  }, []);

  return { status, setLoading, setDone, reset };
}
