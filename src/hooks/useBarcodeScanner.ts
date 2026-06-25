import { useEffect, useRef, useState, useCallback } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { NotFoundException } from "@zxing/library";

interface UseBarcodeScannerOptions {
  onDetect: (code: string) => void;
  /** Pause detection briefly after a hit so the same label isn't scanned 10x/sec. */
  cooldownMs?: number;
  enabled?: boolean;
}

export function useBarcodeScanner({
  onDetect,
  cooldownMs = 1500,
  enabled = true,
}: UseBarcodeScannerOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const lastHitRef = useRef<{ code: string; at: number } | null>(null);

  const [isStarting, setIsStarting] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setIsActive(false);
  }, []);

  const start = useCallback(async () => {
    if (!videoRef.current) return;
    setIsStarting(true);
    setError(null);

    try {
      if (!readerRef.current) {
        readerRef.current = new BrowserMultiFormatReader();
      }

      const controls = await readerRef.current.decodeFromVideoDevice(
        undefined, // let the browser pick the default/rear camera
        videoRef.current,
        (result, err) => {
          if (result) {
            const code = result.getText();
            const now = Date.now();
            const last = lastHitRef.current;
            if (last && last.code === code && now - last.at < cooldownMs) {
              return; // debounce repeated reads of the same label
            }
            lastHitRef.current = { code, at: now };
            onDetect(code);
          } else if (err && !(err instanceof NotFoundException)) {
            // NotFoundException fires continuously while no code is in frame — ignore it.
            // Other errors are worth surfacing.
            console.warn("Scanner read error:", err);
          }
        }
      );

      controlsRef.current = controls;
      setIsActive(true);
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : "Could not access the camera.";
      const name = err instanceof Error ? err.name : "";
      const friendly =
        name === "NotFoundError" || /requested device not found/i.test(rawMessage)
          ? "No camera found on this device. Use \"Type code\" to enter order numbers manually."
          : name === "NotAllowedError" || /permission denied/i.test(rawMessage)
          ? "Camera access was denied. Allow camera access in your browser settings, then reload."
          : name === "NotReadableError"
          ? "The camera is already in use by another app. Close it and reload."
          : rawMessage;
      setError(friendly);
      setIsActive(false);
    } finally {
      setIsStarting(false);
    }
  }, [cooldownMs, onDetect]);

  useEffect(() => {
    if (enabled) {
      start();
    } else {
      stop();
    }
    return () => stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return { videoRef, isStarting, isActive, error, restart: start };
}
