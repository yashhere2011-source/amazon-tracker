import { useEffect, useRef } from "react";

/**
 * Calls `callback` immediately and then every `intervalMs`, as long as the
 * tab is visible. This is how orders/scans made on one phone show up on
 * another phone without a websocket server — simple, reliable, good enough
 * for a few-second-latency warehouse workflow.
 */
export function usePolling(callback: () => void, intervalMs: number, enabled = true) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!enabled) return;

    callbackRef.current();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        callbackRef.current();
      }
    }, intervalMs);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        callbackRef.current();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [intervalMs, enabled]);
}
