"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { TemanTumbuh } from "./teman-tumbuh";
import { AvatarScene } from "./avatar-scene";
import { useFlip } from "./flip-stage";
import { toast } from "@/components/toast";
import { hourJakarta, itemOf, moodOf, type AvatarConfig, type Mood } from "@/lib/avatar";
import { Ornaments } from "./ornaments";
import { REVEAL_KEY } from "./feed-celebrate";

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

export function AvatarPlay({ a, mood, size, hat, sky, plus, moves = [], fed = 0 }: { a: AvatarConfig; mood: Mood; size: number; hat: boolean; sky: "pagi" | "siang" | "sore" | "malam"; plus: boolean; moves?: string[]; fed?: number }) {
  // Sebelum → sesudah makan (Ridha, 14 Des 2026): datang dari pop-up "Lihat taman", tampilkan ekspresi lama 2,5 detik, lalu berubah + ornamen.
  const [reveal, setReveal] = useState<{ phase: "before" | "after"; mood: Mood; before: number } | null>(null);
  useEffect(() => {
    let r: { before: number; after: number; at: number } | null = null;
    try {
      r = JSON.parse(sessionStorage.getItem(REVEAL_KEY) || "null");
      sessionStorage.removeItem(REVEAL_KEY);
    } catch {}
    if (!r || Date.now() - r.at > 120_000 || r.before >= fed) return;
    setReveal({ phase: "before", mood: moodOf(r.before, hourJakarta(), null), before: r.before });
    const t = window.setTimeout(() => {
      setReveal((x) => (x ? { ...x, phase: "after" } : x));
      setN((x) => x + 1);
      setTrick("lompat");
    }, 2600);
    const t2 = window.setTimeout(() => setReveal(null), 9000);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(t2);
    };
    // Sekali saat Taman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Gerakan yang dibeli di Toko Avatar (kunci gerak_xxx → kelas tr-xxx).
  const bought = moves.filter((k) => itemOf(k)?.slot === "move").map((k) => ({ key: k.slice(6), label: itemOf(k)!.label }));
  const [trick, setTrick] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const f = useFlip();
  const busy = useRef(false);
  // Cerita ke Tumbu: ekspresi mengikuti cerita (event "eclub:avatar-mood"), lalu kembali normal.
  const [talk, setTalk] = useState<Mood | null>(null);
  useEffect(() => {
    let t = 0;
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ mood: Mood; ms?: number }>).detail;
      if (!d?.mood) return;
      setTalk(d.mood);
      if (d.mood === "girang" || d.mood === "senang") {
        setTrick(d.mood === "girang" ? "putar" : "lompat");
        setN((x) => x + 1);
      }
      window.clearTimeout(t);
      t = window.setTimeout(() => setTalk(null), d.ms ?? 15_000);
    };
    window.addEventListener("eclub:avatar-mood", on);
    return () => {
      window.removeEventListener("eclub:avatar-mood", on);
      window.clearTimeout(t);
    };
  }, []);
  const shownMood = reveal?.phase === "before" ? reveal.mood : (talk ?? mood);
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
      <div className="relative w-full">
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
          <TemanTumbuh a={a} mood={shownMood} size={size} hat={hat} />
        </button>
      </AvatarScene>
      {/* Hiasan tenang sesuai capaian hari ini; semburan saat baru diberi makan. */}
      {reveal?.phase === "after" ? <Ornaments level={fed} burst seed={fed + 10} /> : !reveal && fed > 0 && <Ornaments level={fed} seed={fed} />}
      {reveal && (
        <p key={reveal.phase} className={`reveal-in absolute top-2 left-1/2 z-30 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap shadow-soft ${reveal.phase === "before" ? "bg-white/90 text-muted" : "bg-gold text-white"}`}>
          {reveal.phase === "before" ? `Tadi: makan ${reveal.before}/4…` : `Sekarang: makan ${fed}/4! ${fed >= 4 ? "Paling bahagia 🎉" : "Makin ceria ✨"}`}
        </p>
      )}
      </div>
      <div className="no-scrollbar mt-2 flex w-0 min-w-full gap-1.5 overflow-x-auto pb-1 [&>button]:shrink-0">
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
