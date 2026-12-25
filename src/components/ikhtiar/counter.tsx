"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Mic, MicOff, Minus, Pause, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Tasbih } from "@/components/amalan/tasbih";
import { tick } from "@/components/amalan/tick";
import { useSpeech } from "@/components/amalan/use-speech";
import { askConfirm } from "@/components/confirm";
import { useBackGuard } from "@/lib/use-back-guard";
import { countUtterances } from "@/lib/amalan";
import { WORDS, pickClosing, readingOf, rib, titleOf, type Closing, type Faith, type OwnItem, type Session, type Step } from "@/lib/ikhtiar";

const LAST = "eclub_ikhtiar_penutup";
const SOUND = "eclub_ikhtiar_bunyi";
/** Bacaan yang kata kuncinya sama dengan dzikir di game. Lainnya dihitung dari panjang ucapan. */
const VOICE_KEY: Record<string, string> = { subhanallah: "subhanallah", tasbih_hamdi: "subhanallah", alhamdulillah: "alhamdulillah", allahuakbar: "allahuakbar", tahlil: "tahlil", tahlil_tutup: "tahlil", astaghfirullah: "astaghfirullah", istighfar100: "astaghfirullah", shalawat: "shalawat", shalawat1000: "shalawat" };
const short = (s: string) => (s.length > 34 ? `${s.slice(0, 33)}…` : s);

const TOOL = "flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5";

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
export function Counter({ session, title, from, faith, own, onUpdate, onRestart, onClose: closed }: { session: Session; title: string; /** Langkah yang dibuka lebih dulu. */ from?: number; faith: Faith; own: OwnItem[]; onUpdate: (s: Session, steps: Step[]) => Session; onRestart: (s: Session) => Session; onClose: () => void }) {
  const sure = useRef<() => boolean | Promise<boolean>>(() => true);
  const onClose = useBackGuard(closed, () => sure.current());
  const [s, setS] = useState(session);
  const first = (l: Step[]) => Math.max(0, l.findIndex((x) => x.c < x.n));
  const [idx, setIdx] = useState(from !== undefined && s.steps[from]?.c < s.steps[from]?.n ? from : first(s.steps));
  const [between, setBetween] = useState(false);
  const [closing, setClosing] = useState<Closing | null>(null);
  const [mic, setMic] = useState(false);
  const [sound, setSound] = useState(false);
  const cur = useRef(s);
  useEffect(() => {
    try {
      setSound(localStorage.getItem(SOUND) === "1");
    } catch {}
  }, []);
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
  const add = (by = 1) => {
    if (between || closing) return;
    const now = cur.current.steps[idx];
    if (now.c >= now.n) return;
    const steps = apply(now.c + by);
    const full = steps[idx].c >= steps[idx].n;
    try {
      navigator.vibrate?.(full ? [60, 60, 60] : 35);
    } catch {}
    if (sound && !mic) tick(full);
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

  // Hitung dengan suara, sama seperti di game. Mikrofon hanya menyala kalau ditekan, dan mati saat pindah aplikasi.
  const counted = useRef(new Map<number, number>());
  const speech = useSpeech((segments, session, isFinal) => {
    const key = VOICE_KEY[step.k];
    const item = { kind: key ? ("dzikir" as const) : ("doa" as const), key, latin: t.latin };
    const n = segments.reduce((a, seg, i) => a + countUtterances(seg, item, isFinal || i < segments.length - 1), 0);
    const before = counted.current.get(session) ?? 0;
    if (n <= before) return;
    counted.current.set(session, n);
    add(n - before);
  });
  const { start: micStart, stop: micStop } = speech;
  const micActive = mic && !between && !closing && step.n > 1;
  useEffect(() => {
    if (micActive) micStart();
    else micStop();
  }, [micActive, idx, micStart, micStop]);
  useEffect(() => {
    const off = () => document.visibilityState === "hidden" && setMic(false);
    document.addEventListener("visibilitychange", off);
    return () => document.removeEventListener("visibilitychange", off);
  }, []);
  useEffect(() => {
    if (speech.error) setMic(false);
  }, [speech.error]);
  const toggleSound = () => {
    if (!sound) tick();
    setSound(!sound);
    try {
      localStorage.setItem(SOUND, sound ? "0" : "1");
    } catch {}
  };

  const restart = async () => {
    if (!(await askConfirm("Ulang hitungan ini dari nol?", "Ya, ulang", "info"))) return;
    cur.current = onRestart(cur.current);
    setS(cur.current);
    setIdx(0);
    setBetween(false);
  };

  const total = s.steps.reduce((a, x) => a + x.n, 0);
  const said = s.steps.reduce((a, x) => a + x.c, 0);
  // Tombol kembali di HP bisa saja hanya kepencet. Belum menghitung atau sudah selesai = langsung balik ke daftar.
  sure.current = () => !!closing || !said || askConfirm(`Berhenti dulu? Hitunganmu (${rib(said)} dari ${rib(total)}) tetap tersimpan dan bisa dilanjutkan.`, "Ya, berhenti", "info");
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
            <button type="button" data-no-busy onClick={() => add()} className="w-full rounded-full bg-white py-4 text-base font-bold text-brand">
              Sudah dibaca
            </button>
          ) : (
            <>
              <Tasbih count={step.c} target={step.n} onTap={() => add()} label={t.title} plain={!WORDS[faith].beads} />
              {(mic || speech.error) && (
                <p className="mt-2 text-center text-xs text-white/75" aria-live="polite">
                  {speech.error ?? (speech.voice ? "Mendengar…" : "Ucapkan bacaannya, hitungan bertambah sendiri. Suaramu tidak direkam EClub.")}
                </p>
              )}
              <div className="mt-2 grid grid-flow-col auto-cols-fr text-xs font-semibold text-white/85">
                <button type="button" data-no-busy disabled={!step.c} onClick={() => apply(cur.current.steps[idx].c - 1)} className={`${TOOL} disabled:opacity-40`}>
                  <Minus className="h-5 w-5" /> Kurangi 1
                </button>
                {speech.supported && (
                  <button type="button" data-no-busy aria-pressed={mic} onClick={() => setMic(!mic)} className={`${TOOL} ${mic ? "bg-gold text-white" : ""} ${mic && speech.voice ? "ring-2 ring-white/70" : ""}`}>
                    {mic ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />} Pakai suara
                  </button>
                )}
                <button type="button" data-no-busy aria-pressed={sound} onClick={toggleSound} className={TOOL}>
                  {sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />} {sound ? "Bunyi nyala" : "Bunyi mati"}
                </button>
                <button type="button" data-no-busy onClick={restart} className={TOOL}>
                  <RotateCcw className="h-5 w-5" /> Ulang
                </button>
              </div>
            </>
          )}
          <button type="button" data-no-busy onClick={onClose} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white/15 text-base font-bold">
            <Pause className="h-5 w-5" /> Jeda
          </button>
        </footer>
      )}
    </div>
  );
}
