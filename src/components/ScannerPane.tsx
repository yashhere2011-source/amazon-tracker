import { useCallback, useEffect, useState } from "react";
import { Camera, CameraOff, PackageCheck, PackageX, ScanLine, Keyboard } from "lucide-react";
import { useBarcodeScanner } from "../hooks/useBarcodeScanner";
import { playPackedSound, playDuplicateSound, playNotFoundSound } from "../lib/sounds";
import type { ScanResponse } from "../types";

interface ScannerPaneProps {
  onScan: (code: string) => Promise<ScanResponse>;
}

type FlashState = { kind: "packed" | "duplicate" | "not_found"; message: string } | null;

export function ScannerPane({ onScan }: ScannerPaneProps) {
  const [flash, setFlash] = useState<FlashState>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [busy, setBusy] = useState(false);

  const handleDetect = useCallback(
    async (code: string) => {
      if (busy) return;
      setBusy(true);
      try {
        const response = await onScan(code);
        if (response.result === "packed") {
          playPackedSound();
          setFlash({ kind: "packed", message: response.message });
        } else if (response.result === "duplicate") {
          playDuplicateSound();
          setFlash({ kind: "duplicate", message: response.message });
        } else {
          playNotFoundSound();
          setFlash({ kind: "not_found", message: response.message });
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, onScan]
  );

  useEffect(() => {
    if (!flash) return;
    const duration = flash.kind === "duplicate" ? 1300 : 950;
    const t = setTimeout(() => setFlash(null), duration);
    return () => clearTimeout(t);
  }, [flash]);

  const { videoRef, isStarting, isActive, error } = useBarcodeScanner({
    onDetect: handleDetect,
  });

  const handleManualSubmit = () => {
    if (!manualCode.trim()) return;
    handleDetect(manualCode.trim());
    setManualCode("");
    setManualOpen(false);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink-950">
      <video
        ref={videoRef}
        className="h-full w-full object-cover [transform:scaleX(-1)]"
        muted
        playsInline
        autoPlay
      />

      {/* Idle / error state overlay */}
      {!isActive && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink-950">
          {error ? (
            <>
              <CameraOff size={32} className="text-signal-red" />
              <p className="max-w-xs text-center text-sm text-mist-300">{error}</p>
            </>
          ) : (
            <>
              <Camera size={28} className="text-mist-300 animate-pulse" />
              <p className="text-sm text-mist-300">
                {isStarting ? "Starting camera…" : "Waiting for camera…"}
              </p>
            </>
          )}
        </div>
      )}

      {/* Viewfinder reticle */}
      {isActive && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative h-[58%] w-[78%] max-w-md">
            {[
              "top-0 left-0 border-t-2 border-l-2 rounded-tl-xl",
              "top-0 right-0 border-t-2 border-r-2 rounded-tr-xl",
              "bottom-0 left-0 border-b-2 border-l-2 rounded-bl-xl",
              "bottom-0 right-0 border-b-2 border-r-2 rounded-br-xl",
            ].map((cls, i) => (
              <div
                key={i}
                className={`absolute h-7 w-7 border-signal-amber/80 ${cls}`}
              />
            ))}
            <div className="absolute left-0 right-0 h-[2px] bg-signal-amber/70 shadow-[0_0_12px_2px_rgba(245,166,35,0.6)] animate-scan-line" />
          </div>
        </div>
      )}

      {/* Top hint bar */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between gap-2 p-3">
        <div className="flex items-center gap-1.5 rounded-full bg-ink-900/70 px-3 py-1.5 text-xs font-medium text-mist-200 backdrop-blur-sm">
          <ScanLine size={13} className="text-signal-amber" />
          Point camera at order barcode
        </div>
        <button
          onClick={() => setManualOpen((o) => !o)}
          className="flex items-center gap-1.5 rounded-full bg-ink-900/70 px-3 py-1.5 text-xs font-medium text-mist-200 backdrop-blur-sm active:scale-95 transition"
        >
          <Keyboard size={13} />
          Type code
        </button>
      </div>

      {/* Manual entry popover */}
      {manualOpen && (
        <div className="absolute left-3 right-3 top-14 z-20 rounded-2xl bg-ink-800 p-3 shadow-2xl ring-1 ring-ink-600">
          <label className="mb-1.5 block text-xs font-medium text-mist-300">
            Enter order ID or tracking ID
          </label>
          <div className="flex gap-2">
            <input
              autoFocus
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleManualSubmit()}
              placeholder="171-1234567-1234567"
              className="flex-1 rounded-xl bg-ink-700 px-3 py-2 font-mono-code text-sm text-mist-100 placeholder:text-mist-300/50 outline-none ring-1 ring-ink-500 focus:ring-signal-amber"
            />
            <button
              onClick={handleManualSubmit}
              className="rounded-xl bg-signal-amber px-4 py-2 text-sm font-semibold text-ink-900 active:scale-95 transition"
            >
              Check
            </button>
          </div>
        </div>
      )}

      {/* Full-pane result flash — the signature feedback moment */}
      {flash?.kind === "packed" && (
        <div className="animate-sweep-green pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-signal-green/35">
          <div className="flex items-center justify-center rounded-full bg-signal-green p-4 shadow-lg">
            <PackageCheck size={36} className="text-ink-950" strokeWidth={2.5} />
          </div>
          <p className="rounded-full bg-ink-950/70 px-4 py-1.5 font-display text-sm font-semibold text-mist-50 backdrop-blur-sm">
            {flash.message}
          </p>
        </div>
      )}

      {flash?.kind === "duplicate" && (
        <div className="pointer-events-none absolute inset-0">
          <div className="animate-pulse-red-bg absolute inset-0 bg-signal-red" />
          <div className="animate-fade-in-fast absolute inset-0 flex flex-col items-center justify-center gap-3">
            <div className="flex items-center justify-center rounded-full bg-signal-red p-4 shadow-lg">
              <PackageX size={36} className="text-ink-950" strokeWidth={2.5} />
            </div>
            <p className="rounded-full bg-ink-950 px-4 py-1.5 font-display text-base font-bold text-mist-50 shadow-lg">
              ALREADY PACKED
            </p>
            <p className="rounded-full bg-ink-950 px-3 py-1 text-xs text-mist-200 shadow-lg">
              {flash.message}
            </p>
          </div>
        </div>
      )}

      {flash?.kind === "not_found" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
          <p className="rounded-full bg-ink-950/85 px-4 py-2 text-sm font-medium text-signal-amber ring-1 ring-signal-amber/40">
            {flash.message}
          </p>
        </div>
      )}
    </div>
  );
}
