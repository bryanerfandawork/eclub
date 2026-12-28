"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Maximize2, Minimize2, RotateCw, X } from "lucide-react";
import { BackLayer } from "@/lib/back-layer";

/** Simpan kanvas sebagai WEBP; HP yang tidak bisa membuat WEBP (iPhone lama) memakai JPG supaya tetap ringan. */
export async function canvasFile(c: HTMLCanvasElement, name: string, q = 0.85): Promise<File | null> {
  const make = (type: string) => new Promise<Blob | null>((r) => c.toBlob(r, type, q));
  let b = await make("image/webp");
  if (b?.type !== "image/webp") b = await make("image/jpeg");
  return b ? new File([b], `${name}.${b.type === "image/webp" ? "webp" : "jpg"}`, { type: b.type }) : null;
}

type Props = {
  file: File;
  /** Ukuran hasil. Perbandingan bingkai mengikuti ukuran ini. */
  out: { w: number; h: number };
  title: string;
  /** Bingkai bulat (foto profil). */
  round?: boolean;
  /** Boleh diperkecil sampai seluruh gambar terlihat; sisanya diberi latar putih (logo panjang, foto tegak). */
  fit?: boolean;
  /** Teks kecil di samping judul, mis. "Foto 1 dari 3". */
  step?: string;
  okLabel?: string;
  onCancel: () => void;
  onDone: (f: File) => Promise<void>;
};

/**
 * Editor potong foto (Ridha, 20 & 25 Des 2026): geser untuk mengatur posisi, slider / cubit / roda mouse untuk zoom,
 * putar 90°, lalu simpan. Dipakai Linimasa dan semua gambar di Bisnisku.
 */
export function ImageCropper({ file, out, title, round, fit, step, okLabel = "Pakai foto ini", onCancel, onDone }: Props) {
  const aspect = out.w / out.h;
  const frame = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<CanvasImageSource & { width: number; height: number } | null>(null);
  const [bad, setBad] = useState(false);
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
    let live = true;
    i.onload = () => {
      if (!live) return;
      // Foto kamera besar diperkecil dulu supaya geser dan zoom tetap lancar di HP.
      const k = Math.min(1, 2400 / Math.max(i.width, i.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(i.width * k));
      c.height = Math.max(1, Math.round(i.height * k));
      c.getContext("2d")!.drawImage(i, 0, 0, c.width, c.height);
      setZoom(1);
      setImg(c);
    };
    i.onerror = () => live && setBad(true);
    i.src = url;
    return () => {
      live = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => el.clientWidth && setFw(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fh = fw / aspect;
  // Skala dasar: gambar menutupi seluruh bingkai. min < 1 = boleh diperkecil sampai utuh.
  const base = img ? Math.max(fw / img.width, fh / img.height) : 1;
  const min = img && fit ? Math.min(fw / img.width, fh / img.height) / base : 1;
  const s = base * zoom;
  const iw = img ? img.width * s : 0;
  const ih = img ? img.height * s : 0;
  const lim = (p: number, f: number, w: number) => (w <= f ? (f - w) / 2 : Math.min(0, Math.max(f - w, p)));
  const clamp = (p: { x: number; y: number }, w = iw, h = ih) => ({ x: lim(p.x, fw, w), y: lim(p.y, fh, h) });
  // Posisi awal: tengah.
  useEffect(() => {
    if (img) setPos({ x: (fw - img.width * s) / 2, y: (fh - img.height * s) / 2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, fw]);

  // Pratinjau digambar di kanvas: yang terlihat = yang disimpan.
  useEffect(() => {
    const c = view.current;
    if (!c || !img) return;
    const d = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(fw * d);
    c.height = Math.round(fh * d);
    paint(c, d);
  });
  function paint(c: HTMLCanvasElement, k: number) {
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = "high";
    if (img) g.drawImage(img, pos.x * k, pos.y * k, iw * k, ih * k);
  }

  function setZoomAt(z: number) {
    if (!img) return;
    const nz = Math.min(5, Math.max(min, z));
    // Perbesar dari tengah bingkai.
    const cx = (fw / 2 - pos.x) / s;
    const cy = (fh / 2 - pos.y) / s;
    const ns = base * nz;
    setZoom(nz);
    setPos(clamp({ x: fw / 2 - cx * ns, y: fh / 2 - cy * ns }, img.width * ns, img.height * ns));
  }
  function rotate() {
    if (!img) return;
    const c = document.createElement("canvas");
    c.width = img.height;
    c.height = img.width;
    const g = c.getContext("2d")!;
    g.translate(c.width, 0);
    g.rotate(Math.PI / 2);
    g.drawImage(img, 0, 0);
    setZoom(1);
    setImg(c);
  }

  async function ok() {
    if (!img || busy) return;
    setBusy(true);
    const c = document.createElement("canvas");
    c.width = out.w;
    c.height = out.h;
    paint(c, out.w / fw);
    const f = await canvasFile(c, "foto");
    if (f) await onDone(f);
    setBusy(false);
  }

  // Portal ke body: dibuka dari dalam form dan lembar lain tanpa ikut terpotong atau ikut mengirim form.
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 sm:items-center" onClick={(e) => e.stopPropagation()}>
      <BackLayer onBack={() => !busy && onCancel()} />
      <div role="dialog" aria-label={title} className="max-h-[96dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-heading">{title}{step && <span className="ml-2 text-sm font-semibold text-muted">{step}</span>}</h3>
          <button type="button" onClick={onCancel} aria-label="Batal" className="rounded-full p-1.5 hover:bg-paper"><X className="h-5 w-5" /></button>
        </div>
        <div
          ref={frame}
          className={`relative mx-auto cursor-grab touch-none select-none overflow-hidden bg-paper ring-1 ring-line active:cursor-grabbing ${round ? "w-64 max-w-full rounded-full" : aspect <= 1.05 ? "w-72 max-w-full rounded-2xl" : "w-full rounded-2xl"}`}
          style={{ aspectRatio: `${out.w} / ${out.h}` }}
          onWheel={(e) => setZoomAt(zoom * (e.deltaY < 0 ? 1.08 : 0.93))}
          onPointerDown={(e) => {
            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
            pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pts.current.size === 2) {
              const [a, b] = [...pts.current.values()];
              pinch.current = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), z: zoom };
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
            pinch.current = null;
            const rest = [...pts.current.values()][0];
            drag.current = rest ? { x: rest.x, y: rest.y, px: pos.x, py: pos.y } : null;
          }}
          onPointerCancel={(e) => {
            pts.current.delete(e.pointerId);
            pinch.current = null;
            drag.current = null;
          }}
        >
          <canvas ref={view} className="pointer-events-none absolute inset-0 h-full w-full" />
          {bad ? (
            <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-danger">Foto ini tidak bisa dibuka. Pilih foto JPG atau PNG lain.</p>
          ) : (
            !img && <Loader2 className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 animate-spin text-muted" />
          )}
        </div>
        <p className="mt-2 text-center text-xs text-muted">Geser foto untuk mengatur posisi. Zoom dengan slider atau dua jari.</p>
        <input type="range" min={min} max={5} step={0.01} value={zoom} disabled={!img} onChange={(e) => setZoomAt(Number(e.target.value))} className="mt-3 w-full accent-brand" aria-label="Zoom" />
        <div className="mt-2 flex justify-center gap-2 text-xs">
          {fit && min < 0.99 && (
            <button type="button" onClick={() => setZoomAt(zoom <= min + 0.01 ? 1 : min)} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 font-semibold text-heading hover:bg-paper">
              {zoom <= min + 0.01 ? <><Maximize2 className="h-3.5 w-3.5" /> Penuhi bingkai</> : <><Minimize2 className="h-3.5 w-3.5" /> Tampilkan utuh</>}
            </button>
          )}
          <button type="button" onClick={rotate} disabled={!img} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 font-semibold text-heading hover:bg-paper"><RotateCw className="h-3.5 w-3.5" /> Putar</button>
        </div>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onCancel} className="btn-ghost flex-1">Batal</button>
          <button type="button" onClick={ok} disabled={!img || busy} className="btn-primary flex-1">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : okLabel}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
