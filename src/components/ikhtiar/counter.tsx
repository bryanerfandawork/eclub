"use client";

import { useRouter } from "next/navigation";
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
 * Selesai satu bacaan = lanjut sendiri ke bacaan berikutnya setelah 3 detik. Selesai semua = kalimat penutup yang berganti-ganti.
 */
export function Counter({ session, title, from, faith, own, afterPrayer, onUpdate, onRestart, onClose: closed }: { /** Tawarkan membaca Al-Qur'an setelah dzikir sesudah sholat. */ afterPrayer?: boolean; session: Session; title: string; /** Langkah yang dibuka lebih dulu. */ from?: number; faith: Faith; own: OwnItem[]; onUpdate: (s: Session, steps: Step[]) => Session; onRestart: (s: Session) => Session; onClose: () => void }) {
  const router = useRouter();
  const sure = useRef<() => boolean | Promise<boolean>>(() => true);
  const onClose = useBackGuard(closed, () => sure.current());
  const [s, setS] = useState(session);
  const first = (l: Step[]) => Math.max(0, l.findIndex((x) => x.c < x.n));
  const [idx, setIdx] = useState(from !== undefined && s.steps[from] ? from : first(s.steps));
  // Membaca ulang bacaan yang sudah selesai (Ridha, 26 Des 2026): dihitung di layar saja, tanda selesainya tetap.
  // null = menghitung biasa.
  const [redo, setRedo] = useState<number | null>(s.steps[idx].c >= s.steps[idx].n ? 0 : null);
  const redoRef = useRef(redo);
  const again = (c: number | null) => {
    redoRef.current = c;
    setRedo(c);
  };
  /** Saat layar terakhir berganti. Ketukan yang kebablasan sesudahnya diabaikan. */
  const shown = useRef(0);
  const settled = () => Date.now() - shown.current > 700;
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
  const step = redo === null ? s.steps[idx] : { ...s.steps[idx], c: redo };
  const t = textOf(step.k, own);
  // Urut ke bacaan berikutnya. Menghitung biasa melewati yang sudah selesai, membaca ulang tidak.
  const after = (steps: Step[], i: number) => {
    if (redoRef.current !== null && i + 1 < steps.length) return i + 1;
    const n = steps.findIndex((x, k) => k > i && x.c < x.n);
    return n >= 0 ? n : steps.findIndex((x) => x.c < x.n);
  };
  const nextIdx = after(s.steps, idx);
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

  const goTo = (i: number) => {
    const x = cur.current.steps[i];
    if (!x) return;
    shown.current = Date.now();
    again(x.c >= x.n ? 0 : null);
    setIdx(i);
    setBetween(false);
  };
  const finish = () => {
    let last: string | null = null;
    try {
      last = localStorage.getItem(LAST);
    } catch {}
    const c = pickClosing(faith, last);
    try {
      localStorage.setItem(LAST, c.arti);
    } catch {}
    shown.current = Date.now();
    setClosing(c);
  };
  const apply = (c: number) => {
    if (redoRef.current !== null) {
      again(Math.max(0, Math.min(cur.current.steps[idx].n, c)));
      return cur.current.steps;
    }
    const old = cur.current;
    const steps = old.steps.map((x, i) => (i === idx ? { ...x, c: Math.max(0, Math.min(x.n, c)) } : x));
    cur.current = onUpdate(old, steps);
    setS(cur.current);
    return steps;
  };
  const add = (by = 1) => {
    if (between || closing) return;
    const { n } = cur.current.steps[idx];
    // Bacaan 1x berganti sendiri: ketukan ganda tidak boleh ikut menandai bacaan berikutnya.
    if (n === 1 && !settled()) return;
    const c = redoRef.current ?? cur.current.steps[idx].c;
    if (c >= n) return;
    const steps = apply(c + by);
    const full = c + by >= n;
    try {
      navigator.vibrate?.(full ? [60, 60, 60] : 35);
    } catch {}
    if (sound && !mic) tick(full);
    if (!full) return;
    const to = after(steps, idx);
    if (to < 0 || (redoRef.current === null && steps.every((x) => x.c >= x.n))) finish();
    else if (n === 1) goTo(to);
    else {
      shown.current = Date.now();
      setBetween(true);
    }
  };
  // Lanjut sendiri ke bacaan berikutnya. "Istirahat dulu" tetap ada untuk yang mau berhenti.
  const goRef = useRef(() => {});
  goRef.current = () => goTo(nextIdx);
  useEffect(() => {
    if (!between) return;
    const t = setTimeout(() => goRef.current(), 3000);
    return () => clearTimeout(t);
  }, [between]);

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
    if (redoRef.current !== null) return again(0);
    if (!(await askConfirm("Ulang hitungan ini dari nol?", "Ya, ulang", "info"))) return;
    cur.current = onRestart(cur.current);
    setS(cur.current);
    goTo(0);
  };

  const total = s.steps.reduce((a, x) => a + x.n, 0);
  const said = s.steps.reduce((a, x) => a + x.c, 0);
  // Tombol kembali di HP bisa saja hanya kepencet. Belum menghitung atau sudah selesai = langsung balik ke daftar.
  sure.current = () => !!closing || !said || said >= total || redo === 0 || askConfirm(`Berhenti dulu? Hitunganmu (${rib(said)} dari ${rib(total)}) tetap tersimpan dan bisa dilanjutkan.`, "Ya, berhenti", "info");
  return (
    <div role="dialog" aria-modal="true" aria-label={title} data-popup className="fixed inset-0 z-[60] flex flex-col bg-gradient-to-b from-brand to-brand-deep text-white">
      <header className="mx-auto flex w-full max-w-lg shrink-0 items-center gap-3 px-4 pt-[calc(12px+env(safe-area-inset-top))] pb-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{short(title)}</p>
          {s.steps.length > 1 && (
            <p className="text-xs text-white/70">
              Bacaan {idx + 1} dari {s.steps.length}
              {redo !== null && " · dibaca lagi"}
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
            <button type="button" data-no-busy onClick={() => settled() && onClose()} className="mt-6 w-full rounded-full bg-white py-3.5 text-base font-bold text-brand">
              Selesai
            </button>
            {afterPrayer && (
              <button
                type="button"
                data-no-busy
                onClick={() => {
                  if (!settled()) return;
                  // Layar penghitung ditutup dulu lewat riwayat browser, baru pindah halaman.
                  onClose();
                  setTimeout(() => router.replace("/quran"), 150);
                }}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-white/15 py-3.5 text-base font-bold"
              >
                📖 Lanjut baca 1 halaman Al-Qur&apos;an
              </button>
            )}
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
              onClick={() => settled() && goTo(nextIdx)}
              className="relative mt-8 flex overflow-hidden w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3.5 text-base font-bold text-brand"
            >
              <span aria-hidden className="absolute inset-y-0 left-0 w-full origin-left bg-gold/30 motion-safe:animate-[isi_3s_linear_forwards]" />
              <span className="relative">Lanjut {short(next?.title ?? "")}</span> <ChevronRight className="relative h-5 w-5 shrink-0" />
            </button>
            <p className="mt-2 text-xs text-white/70">Lanjut sendiri dalam 3 detik.</p>
            <button type="button" data-no-busy onClick={() => settled() && onClose()} className="mt-3 w-full py-3 text-sm font-semibold text-white/80">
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
