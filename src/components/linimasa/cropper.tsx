"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";

/**
 * Editor potong foto sederhana (Ridha, 20 Des 2026): geser untuk mengatur posisi, slider/cubit untuk memperbesar,
 * lalu OK. Hasil: file WEBP ukuran tetap (sampul 1600x700, foto profil 512x512).
 */
export function Cropper({ file, kind, onCancel, onDone }: { file: File; kind: "cover" | "avatar"; onCancel: () => void; onDone: (f: File) => Promise<void> }) {
  const aspect = kind === "cover" ? 16 / 7 : 1;
  const out = kind === "cover" ? { w: 1600, h: 700 } : { w: 512, h: 512 };
  const frame = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [fw, setFw] = useState(300);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFw(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fh = fw / aspect;
  // Skala dasar: gambar menutupi seluruh bingkai.
  const base = img ? Math.max(fw / img.width, fh / img.height) : 1;
  const s = base * zoom;
  const iw = img ? img.width * s : 0;
  const ih = img ? img.height * s : 0;
  const clamp = (p: { x: number; y: number }, w = iw, h = ih) => ({ x: Math.min(0, Math.max(fw - w, p.x)), y: Math.min(0, Math.max(fh - h, p.y)) });
  // Posisi awal: tengah.
  useEffect(() => {
    if (img) setPos(clamp({ x: (fw - img.width * base) / 2, y: (fh - img.height * base) / 2 }, img.width * base, img.height * base));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, fw]);

  function setZoomAt(z: number) {
    const nz = Math.min(4, Math.max(1, z));
    // Perbesar dari tengah bingkai.
    const cx = (fw / 2 - pos.x) / s;
    const cy = (fh / 2 - pos.y) / s;
    const ns = base * nz;
    setZoom(nz);
    setPos(clamp({ x: fw / 2 - cx * ns, y: fh / 2 - cy * ns }, img!.width * ns, img!.height * ns));
  }

  async function ok() {
    if (!img) return;
    setBusy(true);
    const c = document.createElement("canvas");
    c.width = out.w;
    c.height = out.h;
    const k = out.w / fw;
    c.getContext("2d")!.drawImage(img, pos.x * k, pos.y * k, iw * k, ih * k);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.85));
    if (!blob) return setBusy(false);
    await onDone(new File([blob], `${kind}.webp`, { type: "image/webp" }));
    setBusy(false);
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 sm:items-center">
      <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-bold text-heading">{kind === "cover" ? "Atur sampul" : "Atur foto profil"}</h3>
          <button type="button" onClick={onCancel} aria-label="Batal" className="rounded-full p-1.5 hover:bg-paper"><X className="h-5 w-5" /></button>
        </div>
        <div
          ref={frame}
          className={`relative mx-auto touch-none select-none overflow-hidden bg-paper ${kind === "avatar" ? "w-64 max-w-full rounded-full" : "w-full rounded-2xl"}`}
          style={{ height: fh }}
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
            pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pts.current.size === 2) {
              const [a, b] = [...pts.current.values()];
              pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom };
              drag.current = null;
            } else drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
          }}
          onPointerMove={(e) => {
            if (!pts.current.has(e.pointerId)) return;
            pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pinch.current && pts.current.size === 2) {
              const [a, b] = [...pts.current.values()];
              setZoomAt(pinch.current.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d));
            } else if (drag.current) setPos(clamp({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y }));
          }}
          onPointerUp={(e) => {
            pts.current.delete(e.pointerId);
            if (pts.current.size < 2) pinch.current = null;
            if (pts.current.size === 0) drag.current = null;
          }}
          onPointerCancel={(e) => pts.current.delete(e.pointerId)}
        >
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img.src} alt="" draggable={false} className="pointer-events-none absolute left-0 top-0 max-w-none" style={{ width: iw, height: ih, transform: `translate(${pos.x}px, ${pos.y}px)` }} />
          ) : (
            <Loader2 className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 animate-spin text-muted" />
          )}
        </div>
        <p className="mt-2 text-center text-xs text-muted">Geser foto untuk mengatur posisi. Perbesar dengan slider atau dua jari.</p>
        <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => img && setZoomAt(Number(e.target.value))} className="mt-3 w-full accent-[#8b2220]" aria-label="Perbesar" />
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onCancel} className="btn-ghost flex-1">Batal</button>
          <button type="button" onClick={ok} disabled={!img || busy} className="btn-primary flex-1">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "OK"}</button>
        </div>
      </div>
    </div>
  );
}
