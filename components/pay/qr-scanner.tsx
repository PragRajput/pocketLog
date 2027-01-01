"use client";

import { useEffect, useId, useRef, useState } from "react";

interface Props {
  /** Return false if the code can't be used, and scanning carries on. */
  onResult: (text: string) => boolean;
}

const RETRY_MS = 2500;

// Camera QR scanner backed by html5-qrcode (loaded lazily, client-only).
export function QrScanner({ onResult }: Props) {
  const regionId = "qr-region-" + useId().replace(/\W/g, "");
  const [error, setError] = useState(false);
  // Keep the latest callback without restarting the camera.
  const onResultRef = useRef(onResult);
  useEffect(() => { onResultRef.current = onResult; }, [onResult]);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let scanner: any = null;
    let nextScanAt = 0;

    import("html5-qrcode")
      .then(({ Html5Qrcode }) => {
        if (cancelled) return;
        scanner = new Html5Qrcode(regionId, false);
        return scanner.start(
          { facingMode: "environment" },
          // Sized to the picture: a fixed box is wider than the video on small phones.
          { fps: 10, qrbox: (w: number, h: number) => { const side = Math.floor(Math.min(w, h) * 0.75); return { width: side, height: side }; } },
          (decoded: string) => {
            if (Date.now() < nextScanAt) return;
            nextScanAt = onResultRef.current(decoded) ? Infinity : Date.now() + RETRY_MS;
          },
          () => { /* no code in this frame */ },
        );
      })
      .catch(() => { if (!cancelled) setError(true); });

    return () => {
      cancelled = true;
      // stop() throws straight away if the camera never started.
      try { scanner?.stop().then(() => scanner.clear()).catch(() => {}); } catch { /* nothing to stop */ }
    };
  }, [regionId]);

  return (
    <div className="space-y-2">
      <div id={regionId} className="w-full overflow-hidden rounded-xl bg-black/5 [&_video]:rounded-xl" />
      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Couldn&apos;t open the camera. Allow camera access for Pocketlog in your browser settings, or go back and type the UPI ID.
        </p>
      ) : (
        <p className="text-center text-sm text-gray-600">Point your camera at the UPI QR code.</p>
      )}
    </div>
  );
}
