"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";

const FlipCtx = createContext<{ flip: () => void; flipped: boolean } | null>(null);
export const useFlip = () => useContext(FlipCtx);

/**
 * Kartu bolak-balik di Taman Tumbuh (Ridha, 14 Des 2026): depan = panggung avatar, belakang = Kartu Karakter.
 * Ketuk avatar atau tulisan "Karaktermu" untuk membalik. Link #karakter langsung membuka sisi belakang.
 */
export function FlipStage({ front, back }: { front: ReactNode; back: ReactNode }) {
  const [flipped, setFlipped] = useState(false);
  const [hint, setHint] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // Geser (swipe) kiri/kanan untuk membalik, di depan maupun belakang (Ridha, 14 Des 2026).
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(0);
  // Tinggi kotak mengikuti sisi yang sedang tampil, supaya tidak ada ruang kosong (Ridha, 14 Des 2026).
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const [h, setH] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const el = flipped ? backRef.current : frontRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => setH(el.offsetHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [flipped]);
  useEffect(() => {
    try {
      // Contoh gerakan tampil sampai kartu pertama kali dibalik, paling banyak 3 kali buka.
      const n = Number(localStorage.getItem("eclub_flip_hint") ?? 0);
      if (!localStorage.getItem("eclub_flip_seen") && n < 3) {
        localStorage.setItem("eclub_flip_hint", String(n + 1));
        setHint(true);
      }
    } catch {}
  }, []);
  useEffect(() => {
    const open = () => {
      if (location.hash === "#karakter") {
        setFlipped(true);
        box.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  const flip = () => {
    setFlipped((f) => !f);
    if (hint) {
      setHint(false);
      try {
        localStorage.setItem("eclub_flip_seen", "1");
      } catch {}
    }
  };
  return (
    <FlipCtx.Provider value={{ flip, flipped }}>
      <div ref={box} id="karakter" data-hash-self className="flip-wrap scroll-mt-24">
        <div
          className={`flip-inner touch-pan-y ${flipped ? "flipped" : ""} ${hint && !flipped ? "flip-hint" : ""}`}
          style={{ height: h }}
          onPointerDown={(e) => {
            // Memilih teks di kotak Cerita ke Tumbu bukan menggeser kartu.
            if ((e.target as HTMLElement).closest("input, textarea, select, label")) return;
            touch.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            const t = touch.current;
            touch.current = null;
            if (!t) return;
            const dx = e.clientX - t.x;
            const dy = e.clientY - t.y;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
              swiped.current = Date.now();
              flip();
            }
          }}
          onPointerCancel={() => {
            touch.current = null;
          }}
          onClickCapture={(e) => {
            // Setelah menggeser, jangan ikut membuka link/tes di bawah jari.
            if (Date.now() - swiped.current < 400) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
        >
          <div ref={frontRef} aria-hidden={flipped} inert={flipped} className={`relative ${flipped ? "pointer-events-none" : ""}`}>
            {front}
            {hint && !flipped && (
              <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[38%] z-20 flex flex-col items-center">
                <span className="swipe-hand text-4xl drop-shadow">👆</span>
                <span className="mt-1 rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold text-white">Geser untuk lihat Kartu Karakter</span>
              </div>
            )}
          </div>
          <div ref={backRef} className={`flip-back ${flipped ? "" : "pointer-events-none"}`} aria-hidden={!flipped} inert={!flipped}>
            <div className="relative">
              <button type="button" onClick={flip} className="absolute top-4 right-4 z-10 inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25">
                <RotateCcw className="h-3.5 w-3.5" /> Balik
              </button>
              {back}
              <p className="pointer-events-none mt-2 text-center text-[11px] text-white/60">↔ Geser kartu untuk kembali ke avatar</p>
            </div>
          </div>
        </div>
      </div>
    </FlipCtx.Provider>
  );
}

/** Tulisan "Karaktermu: …" di atas avatar. Ketuk untuk membalik ke Kartu Karakter. */
export function CharacterTag({ label, night }: { label: string | null; night: boolean }) {
  const f = useFlip();
  return (
    <button type="button" onClick={f?.flip} className={`mb-2 inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${night ? "bg-white/10 text-gold" : "bg-white/80 text-brand"}`}>
      <span className="truncate">{label ? `Karaktermu: ${label}` : "Kenali karaktermu"}</span>
      <span aria-hidden>↻</span>
    </button>
  );
}
