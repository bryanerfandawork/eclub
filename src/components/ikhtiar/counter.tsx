"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Minus, Pause, RotateCcw } from "lucide-react";
import { Tasbih } from "@/components/amalan/tasbih";
import { askConfirm } from "@/components/confirm";
import { pickClosing, readingOf, rib, titleOf, type Closing, type Faith, type OwnItem, type Session, type Step } from "@/lib/ikhtiar";

const LAST = "eclub_ikhtiar_penutup";
const short = (s: string) => (s.length > 34 ? `${s.slice(0, 33)}…` : s);

/** Judul & teks satu langkah, juga untuk bacaan sendiri. */
export function textOf(k: string, own: OwnItem[]) {
  const r = readingOf(k);
  if (r) return { title: titleOf(r), ar: r.ar, latin: r.latin, arti: r.arti, src: r.src };
  const i = own.find((x) => x.id === k);
  return { title: i?.title ?? "Bacaan", ar: undefined, latin: i?.body ?? "", arti: undefined, src: undefined };
}

/**
 * Layar hitung penuh. Bisa ditutup kapan saja: hitungan tetap tersimpan dan bisa dilanjutkan.
 * Selesai satu bacaan = pilihan lanjut ke bacaan berikutnya. Selesai semua = kalimat penutup yang berganti-ganti.
 */
export function Counter({ session, title, from, faith, own, onUpdate, onRestart, onClose }: { session: Session; title: string; /** Langkah yang dibuka lebih dulu. */ from?: number; faith: Faith; own: OwnItem[]; onUpdate: (s: Session, steps: Step[]) => Session; onRestart: (s: Session) => Session; onClose: () => void }) {
  const [s, setS] = useState(session);
  const first = (l: Step[]) => Math.max(0, l.findIndex((x) => x.c < x.n));
  const [idx, setIdx] = useState(from !== undefined && s.steps[from]?.c < s.steps[from]?.n ? from : first(s.steps));
  const [between, setBetween] = useState(false);
  const [closing, setClosing] = useState<Closing | null>(null);
  const cur = useRef(s);
  const box = useRef<HTMLDivElement>(null);
  const step = s.steps[idx];
  const t = textOf(step.k, own);
  const nextIdx = s.steps.findIndex((x) => x.c < x.n);
  const next = nextIdx >= 0 ? textOf(s.steps[nextIdx].k, own) : null;

  // Halaman di belakang tidak ikut bergeser, layar HP tidak mati saat menghitung, tombol Esc = jeda.
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let lock: { release: () => Promise<void> } | null = null;
    const wake = () => {
      const w = (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      if (w && document.visibilityState === "visible") w.request("screen").then((l) => (lock = l)).catch(() => {});
    };
    wake();
    document.addEventListener("visibilitychange", wake);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("visibilitychange", wake);
      void lock?.release().catch(() => {});
    };
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("[role=alertdialog]") && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  useEffect(() => {
    // Kurung kurawal wajib: di Chrome baru scrollTo mengembalikan Promise, yang tidak boleh jadi hasil useEffect.
    box.current?.scrollTo({ top: 0 });
  }, [idx, between]);

  const apply = (c: number) => {
    const old = cur.current;
    const steps = old.steps.map((x, i) => (i === idx ? { ...x, c: Math.max(0, Math.min(x.n, c)) } : x));
    cur.current = onUpdate(old, steps);
    setS(cur.current);
    return steps;
  };
  const add = () => {
    if (between || closing) return;
    const now = cur.current.steps[idx];
    if (now.c >= now.n) return;
    const steps = apply(now.c + 1);
    const full = steps[idx].c >= steps[idx].n;
    try {
      navigator.vibrate?.(full ? [40, 60, 40] : 12);
    } catch {}
    if (!full) return;
    if (steps.every((x) => x.c >= x.n)) {
      let last: string | null = null;
      try {
        last = localStorage.getItem(LAST);
      } catch {}
      const c = pickClosing(faith, last);
      try {
        localStorage.setItem(LAST, c.arti);
      } catch {}
      setClosing(c);
    } else if (steps[idx].n === 1) setIdx(steps.findIndex((x) => x.c < x.n));
    else setBetween(true);
  };
  const restart = async () => {
    if (!(await askConfirm("Ulang hitungan ini dari nol?", "Ya, ulang", "info"))) return;
    cur.current = onRestart(cur.current);
    setS(cur.current);
    setIdx(0);
    setBetween(false);
  };

  const total = s.steps.reduce((a, x) => a + x.n, 0);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} data-popup className="fixed inset-0 z-[60] flex flex-col bg-gradient-to-b from-brand to-brand-deep text-white">
      <header className="mx-auto flex w-full max-w-lg shrink-0 items-center gap-3 px-4 pt-[calc(12px+env(safe-area-inset-top))] pb-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{short(title)}</p>
          {s.steps.length > 1 && (
            <p className="text-xs text-white/70">
              Bacaan {Math.min(idx + 1, s.steps.length)} dari {s.steps.length}
            </p>
          )}
        </div>
        {!closing && (
          <button type="button" data-no-busy onClick={onClose} className="flex min-h-10 items-center gap-1.5 rounded-full bg-white/15 px-4 text-sm font-semibold">
            <Pause className="h-4 w-4" /> Jeda
          </button>
        )}
      </header>
      {s.steps.length > 1 && (
        <div className="mx-auto flex w-full max-w-lg shrink-0 gap-1 px-4" aria-hidden>
          {s.steps.map((x, i) => (
            <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
              <span className="block h-full rounded-full bg-gold transition-[width]" style={{ width: `${(x.c / x.n) * 100}%` }} />
            </span>
          ))}
        </div>
      )}

      <div ref={box} className="mx-auto flex w-full max-w-lg flex-1 flex-col overflow-y-auto px-5 py-4">
        {closing ? (
          <div className="m-auto w-full py-6 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gold text-white">
              <Check className="h-8 w-8" strokeWidth={3} />
            </span>
            <p className="mt-4 text-lg font-bold">{s.steps.length > 1 ? "Semua bacaan selesai" : `${short(t.title)} selesai`}</p>
            <p className="text-sm text-white/75">{rib(total)} kali. Semoga jadi jalan kebaikanmu hari ini.</p>
            <div className="mt-6 rounded-3xl bg-white/10 p-5">
              {closing.ar && (
                <p dir="rtl" lang="ar" className="font-serif text-2xl leading-loose">
                  {closing.ar}
                </p>
              )}
              <p className="mt-2 text-base leading-relaxed">&ldquo;{closing.arti}&rdquo;</p>
              <p className="mt-2 text-xs font-semibold text-gold">{closing.src}</p>
            </div>
            <button type="button" data-no-busy onClick={onClose} className="mt-6 w-full rounded-full bg-white py-3.5 text-base font-bold text-brand">
              Selesai
            </button>
          </div>
        ) : between ? (
          <div className="m-auto w-full py-6 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success">
              <Check className="h-8 w-8" strokeWidth={3} />
            </span>
            <p className="mt-4 text-xl font-bold">
              {short(t.title)} {rib(step.n)}x selesai
            </p>
            <button
              type="button"
              data-no-busy
              onClick={() => {
                setIdx(nextIdx);
                setBetween(false);
              }}
              className="mt-8 flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3.5 text-base font-bold text-brand"
            >
              Lanjut {short(next?.title ?? "")} <ChevronRight className="h-5 w-5 shrink-0" />
            </button>
            <button type="button" data-no-busy onClick={onClose} className="mt-3 w-full py-3 text-sm font-semibold text-white/80">
              Istirahat dulu
            </button>
          </div>
        ) : (
          <>
            <div className="my-auto py-2 text-center">
              {t.ar && (
                <p dir="rtl" lang="ar" className={`font-serif leading-loose ${t.ar.length > 260 ? "text-xl" : t.ar.length > 90 ? "text-2xl" : "text-3xl"}`}>
                  {t.ar}
                </p>
              )}
              {!t.ar && t.title !== t.latin && <p className="text-xl font-bold">{t.title}</p>}
              <p className={`mt-2 whitespace-pre-line ${t.ar ? "text-sm text-white/85 italic" : "text-lg leading-relaxed"}`}>{t.latin}</p>
              {t.arti && <p className="mt-1.5 text-sm text-white/70">{t.arti}</p>}
            </div>
          </>
        )}
      </div>

      {!closing && !between && (
        <footer className="mx-auto w-full max-w-lg shrink-0 px-5 pt-1 pb-[calc(16px+env(safe-area-inset-bottom))]">
          {step.n === 1 ? (
            <button type="button" data-no-busy onClick={add} className="w-full rounded-full bg-white py-4 text-base font-bold text-brand">
              Sudah dibaca
            </button>
          ) : (
            <>
              <Tasbih count={step.c} target={step.n} onTap={add} label={t.title} />
              <div className="mt-2 flex items-center justify-between text-sm font-semibold text-white/85">
                <button type="button" data-no-busy disabled={!step.c} onClick={() => apply(cur.current.steps[idx].c - 1)} className="flex min-h-11 items-center gap-1.5 rounded-full px-3 disabled:opacity-40">
                  <Minus className="h-4 w-4" /> Kurangi 1
                </button>
                <button type="button" data-no-busy onClick={restart} className="flex min-h-11 items-center gap-1.5 rounded-full px-3">
                  <RotateCcw className="h-4 w-4" /> Ulang
                </button>
              </div>
            </>
          )}
        </footer>
      )}
    </div>
  );
}
