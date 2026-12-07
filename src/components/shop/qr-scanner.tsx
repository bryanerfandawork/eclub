"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** Pemindai QR dengan kamera HP/laptop. Pakai BarcodeDetector bila ada, selain itu jsQR. */
export function QrScanner({ onResult, onClose }: { onResult: (text: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = false;
    let raf = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      } catch {
        setErr("Kamera tidak bisa dibuka. Izinkan akses kamera di browser, atau ketik nomor member di bawah.");
        return;
      }
      if (stop || !video.current) return;
      video.current.srcObject = stream;
      await video.current.play().catch(() => {});
      const W = window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector };
      const detector = W.BarcodeDetector ? new W.BarcodeDetector({ formats: ["qr_code"] }) : null;
      const jsQR = detector ? null : (await import("jsqr")).default;
      let busy = false;
      const tick = async () => {
        if (stop) return;
        const v = video.current;
        if (v && v.readyState >= 2 && !busy) {
          busy = true;
          try {
            let text = "";
            if (detector) {
              const r = await detector.detect(v);
              text = r[0]?.rawValue ?? "";
            } else if (jsQR && ctx) {
              const w = 480;
              const h = Math.round((v.videoHeight / Math.max(1, v.videoWidth)) * w) || 360;
              canvas.width = w;
              canvas.height = h;
              ctx.drawImage(v, 0, 0, w, h);
              const img = ctx.getImageData(0, 0, w, h);
              text = jsQR(img.data, w, h, { inversionAttempts: "dontInvert" })?.data ?? "";
            }
            if (text) {
              stop = true;
              if (navigator.vibrate) navigator.vibrate(60);
              onResult(text);
              return;
            }
          } catch {
            /* lanjut frame berikutnya */
          }
          busy = false;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onResult]);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black/90" onClick={onClose}>
      <div className="flex items-center justify-between p-4 text-white">
        <p className="flex items-center gap-2 font-semibold"><Camera className="h-5 w-5" /> Pindai Kartu Member</p>
        <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/15" aria-label="Tutup"><X className="h-5 w-5" /></button>
      </div>
      <div className="relative mx-auto aspect-square w-full max-w-md flex-1 sm:flex-none" onClick={(e) => e.stopPropagation()}>
        <video ref={video} playsInline muted className="h-full w-full object-cover" />
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="h-2/3 w-2/3 rounded-3xl border-4 border-gold/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
        </div>
      </div>
      <p className="p-5 text-center text-sm text-white/80">{err || "Arahkan kamera ke QR di Kartu Member (layar HP atau kartu cetak)."}</p>
    </div>
  );
}
