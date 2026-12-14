"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";

const FlipCtx = createContext<{ flip: () => void; flipped: boolean } | null>(null);
export const useFlip = () => useContext(FlipCtx);

/**
 * Kartu bolak-balik di Taman Tumbuh (Ridha, 14 Des 2026): depan = panggung avatar, belakang = Kartu Karakter.
 * Ketuk avatar atau tulisan "Karaktermu" untuk membalik. Link #karakter langsung membuka sisi belakang.
 */
export function FlipStage({ front, back }: { front: ReactNode; back: ReactNode }) {
  const [flipped, setFlipped] = useState(false);
  const box = useRef<HTMLDivElement>(null);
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
  const flip = () => setFlipped((f) => !f);
  return (
    <FlipCtx.Provider value={{ flip, flipped }}>
      <div ref={box} id="karakter" className="flip-wrap scroll-mt-24">
        <div className={`flip-inner ${flipped ? "flipped" : ""}`}>
          <div aria-hidden={flipped} inert={flipped}>
            {front}
          </div>
          <div className="flip-back" aria-hidden={!flipped} inert={!flipped}>
            <div className="relative">
              <button type="button" onClick={flip} className="absolute top-4 right-4 z-10 inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25">
                <RotateCcw className="h-3.5 w-3.5" /> Balik
              </button>
              {back}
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
