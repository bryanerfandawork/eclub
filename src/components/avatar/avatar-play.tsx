"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { TemanTumbuh } from "./teman-tumbuh";
import { AvatarScene } from "./avatar-scene";
import { useFlip } from "./flip-stage";
import { toast } from "@/components/toast";
import { itemOf, type AvatarConfig, type Mood } from "@/lib/avatar";

/**
 * Gerakan Teman Tumbuh (Ridha, 14 Des 2026). Gratis: Lompat, Putar, Goyang. Plus: Salto, Joget, Terbang.
 * Avatar juga bergerak sendiri ±10 detik sekali sesuai suasana hati (lesu/sedih/lapar = menguap saja).
 */
const TRICKS = [
  { key: "lompat", label: "Lompat", emoji: "🦘", plus: false },
  { key: "putar", label: "Putar", emoji: "🔄", plus: false },
  { key: "goyang", label: "Goyang", emoji: "💃", plus: false },
  { key: "salto", label: "Salto", emoji: "🤸", plus: true },
  { key: "joget", label: "Joget", emoji: "🕺", plus: true },
  { key: "terbang", label: "Terbang", emoji: "🎈", plus: true },
] as const;

const TIRED: Mood[] = ["lesu", "sedih", "lapar"];

export function AvatarPlay({ a, mood, size, hat, sky, plus, moves = [] }: { a: AvatarConfig; mood: Mood; size: number; hat: boolean; sky: "pagi" | "siang" | "sore" | "malam"; plus: boolean; moves?: string[] }) {
  // Gerakan yang dibeli di Toko Avatar (kunci gerak_xxx → kelas tr-xxx).
  const bought = moves.filter((k) => itemOf(k)?.slot === "move").map((k) => ({ key: k.slice(6), label: itemOf(k)!.label }));
  const [trick, setTrick] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const f = useFlip();
  const busy = useRef(false);
  const night = sky === "malam";

  const play = useCallback((k: string) => {
    busy.current = true;
    setTrick(k);
    setN((x) => x + 1);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pool = TIRED.includes(mood) ? ["menguap"] : [...TRICKS.filter((t) => plus || !t.plus).map((t) => t.key), ...moves.filter((k) => k.startsWith("gerak_")).map((k) => k.slice(6))];
    const id = window.setInterval(() => {
      if (document.hidden || busy.current) return;
      play(pool[Math.floor(Math.random() * pool.length)]);
    }, 10_000);
    return () => window.clearInterval(id);
  }, [mood, plus, play, moves]);

  return (
    <>
      {/* Panggung ikut tinggi avatar (Ridha 14 Des: avatar diperbesar, ruang kosong di atas diisi). */}
      <AvatarScene sky={sky} height={270}>
        <button
          type="button"
          key={n}
          onClick={() => f?.flip()}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) {
              busy.current = false;
              setTrick(null);
            }
          }}
          className={`block cursor-pointer ${trick ? `tr-${trick}` : ""}`}
          aria-label={`${a.name}. Ketuk untuk melihat Kartu Karakter`}
        >
          <TemanTumbuh a={a} mood={mood} size={size} hat={hat} />
        </button>
      </AvatarScene>
      <div className="mt-2 flex w-full max-w-sm flex-wrap justify-center gap-1.5">
        {TRICKS.map((t) => {
          const locked = t.plus && !plus;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => (locked ? toast(`Gerakan ${t.label} khusus member Plus 🔒`) : play(t.key))}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 ${locked ? (night ? "bg-white/5 text-white/50" : "bg-white/50 text-muted") : night ? "bg-white/15 text-white hover:bg-white/25" : "bg-white/80 text-heading hover:bg-white"}`}
            >
              <span aria-hidden>{t.emoji}</span> {t.label}
              {locked && <Lock className="h-3 w-3 text-gold" />}
            </button>
          );
        })}
        {bought.map((m) => (
          <button key={m.key} type="button" onClick={() => play(m.key)} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-gold/60 transition active:scale-95 ${night ? "bg-gold/25 text-white" : "bg-gold-soft text-heading"}`}>
            <span aria-hidden>✨</span> {m.label}
          </button>
        ))}
      </div>
      {!plus && (
        <Link href="/fitur-plus" className={`mt-1 text-[10px] font-semibold ${night ? "text-gold" : "text-brand"}`}>
          Buka Salto, Joget & Terbang dengan Plus ›
        </Link>
      )}
    </>
  );
}
