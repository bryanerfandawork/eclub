"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Square, Volume2 } from "lucide-react";
import { saveCycle, stillWorking, type CycleInput } from "@/app/actions/pomodoro";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { MusicPicker } from "./picker";
import { allowedMusic, kindOf, registerPlayer, restOf, SEMI_PAGES, semiAllowed, youtubeEmbed, type Music, type PomodoroStart } from "@/lib/pomodoro";
import { audioReady, cancelChimes, chime, playMusic, setVolume, silence, unlockAudio } from "@/lib/pomodoro-audio";

type Session = PomodoroStart & {
  owner: string;
  plus: boolean;
  phase: "focus" | "break" | "ready";
  from: number;
  until: number;
  cycle: number;
  id: string;
  volume: number;
};

const KEY = "eclub_pomodoro";
/** Siklus yang gagal terkirim (tidak ada internet) disimpan lalu dicoba lagi. */
const QUEUE = "eclub_pomodoro_antre";
const read = <T,>(k: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? "null") as T | null;
  } catch {
    return null;
  }
};
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

async function flush(owner: string) {
  const list = read<(CycleInput & { owner: string })[]>(QUEUE) ?? [];
  for (const c of list.filter((x) => x.owner === owner)) {
    const r = await saveCycle(c).catch(() => null);
    if (!r?.ok) return r?.error;
    localStorage.setItem(QUEUE, JSON.stringify((read<CycleInput[]>(QUEUE) ?? []).filter((x) => x.id !== c.id)));
  }
}

/** Pemutar pomodoro: hidup di semua halaman, jadi pindah halaman tidak menghentikannya. */
export function PomodoroPlayer({ owner, plus }: { owner: string; plus: boolean }) {
  const [s, setS] = useState<Session | null>(null);
  const [now, setNow] = useState(0);
  const [sound, setSound] = useState(true);
  const cur = useRef<Session | null>(null);
  const router = useRouter();
  const path = usePathname();
  const [pickOpen, setPickOpen] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  const put = useCallback((next: Session | null) => {
    cur.current = next;
    setS(next);
    setNow(Date.now());
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  }, []);

  const record = useCallback(
    async (x: Session, end: number) => {
      if (end - x.from < 60_000) return;
      const c = { id: x.id, taskId: x.taskId, planId: x.planId, label: x.label, preset: x.preset, startedAt: x.from, endedAt: end, owner: x.owner };
      localStorage.setItem(QUEUE, JSON.stringify([...(read<CycleInput[]>(QUEUE) ?? []), c].slice(-30)));
      const err = await flush(x.owner);
      if (err) toast(err, "error");
      else router.refresh();
    },
    [router],
  );

  const stop = useCallback(async () => {
    const x = cur.current;
    if (!x) return;
    put(null);
    setPickOpen(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    silence();
    cancelChimes();
    if (x.phase === "focus") await record(x, Math.min(Date.now(), x.until));
  }, [put, record]);

  const focus = useCallback(
    (base: Omit<Session, "phase" | "from" | "until" | "id">) => {
      const from = Date.now();
      put({ ...base, phase: "focus", from, until: from + base.preset * 60_000, id: crypto.randomUUID() });
      unlockAudio(base.volume);
      cancelChimes();
      chime("mulai");
      chime("istirahat", base.preset * 60);
      playMusic(base.music);
    },
    [put],
  );

  useEffect(() => {
    registerPlayer({
      start: (req) => {
        void stop();
        focus({ ...req, owner, plus, cycle: 1, volume: Number(localStorage.getItem("eclub_pomodoro_volume") ?? 0.6) });
      },
      stop,
    });
    return () => registerPlayer(null);
  }, [focus, stop, owner, plus]);

  // Lanjutkan sesi setelah halaman dimuat ulang / aplikasi dibuka lagi.
  useEffect(() => {
    const saved = read<Session>(KEY);
    if (saved && saved.owner === owner && Date.now() - saved.until < 12 * 3600_000) {
      put({ ...saved, mode: saved.mode ?? "penuh", music: allowedMusic(saved.music, saved.plus) });
      setSound(false);
    } else if (saved) localStorage.removeItem(KEY);
    void flush(owner);
    return () => silence();
  }, [owner, put]);

  // Detak: pindah fase menurut jam, bukan hitungan, jadi tetap benar setelah HP tertidur.
  useEffect(() => {
    if (!s) return;
    const tick = () => {
      const x = cur.current;
      if (!x) return;
      const t = Date.now();
      setNow(t);
      setSound(audioReady() === true);
      if (t < x.until) return;
      if (x.phase === "focus") {
        silence();
        void record(x, x.until);
        put({ ...x, phase: "break", from: x.until, until: x.until + restOf(x.preset) * 60_000 });
        navigator.vibrate?.([300, 150, 300]);
      } else if (x.phase === "break") {
        put({ ...x, phase: "ready" });
        chime("mulai");
        navigator.vibrate?.(300);
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [s, put, record]);

  // Ikut berhenti bila timer tugas dijeda / distop / selesai, atau shift sudah ditutup.
  const watch = s && s.phase === "focus" && (s.taskId || s.shift) ? s.id : null;
  useEffect(() => {
    if (!watch) return;
    const check = async () => {
      const x = cur.current;
      if (!x || x.id !== watch || Date.now() - x.from < 10_000) return;
      const ok = await stillWorking(x.taskId, x.shift).catch(() => null);
      if (ok === false && cur.current?.id === watch) {
        void stop();
        toast("Pomodoro ikut berhenti karena pekerjaannya berhenti.");
      }
    };
    const id = setInterval(check, 30_000);
    const first = setTimeout(check, 11_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      clearTimeout(first);
      document.removeEventListener("visibilitychange", check);
    };
  }, [watch, stop]);

  // Layar dijaga tetap menyala selama fokus, supaya bunyinya tidak terputus.
  const awake = s?.phase === "focus";
  useEffect(() => {
    if (!awake || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const get = () => {
      if (document.visibilityState === "visible") navigator.wakeLock.request("screen").then((l) => (done ? void l.release() : (lock = l))).catch(() => {});
    };
    get();
    document.addEventListener("visibilitychange", get);
    return () => {
      done = true;
      void lock?.release();
      document.removeEventListener("visibilitychange", get);
    };
  }, [awake]);

  // Lagu YouTube dijeda saat istirahat, dan diputar lagi saat fokus.
  const phase = s?.phase;
  useEffect(() => {
    if (phase) frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: phase === "focus" ? "playVideo" : "pauseVideo", args: [] }), "*");
  }, [phase]);

  // Layar penuh menutupi halaman: halaman di belakangnya tidak ikut tergulir.
  const covered = !!s && (s.mode !== "semi" || !semiAllowed(path));
  useEffect(() => {
    if (!covered) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [covered]);

  if (!s) return null;
  const rest = s.phase !== "focus";
  const resume = () => {
    unlockAudio(s.volume);
    if (s.phase === "focus") {
      playMusic(s.music);
      cancelChimes();
      chime("istirahat", (s.until - Date.now()) / 1000);
    }
    setSound(true);
  };
  const again = () => focus({ ...s, cycle: s.cycle + 1 });
  const pick = (m: Music) => {
    const music = allowedMusic(m, s.plus);
    localStorage.setItem("eclub_pomodoro_music", music);
    put({ ...s, music });
    unlockAudio(s.volume);
    if (s.phase === "focus") playMusic(music);
  };
  const finish = async () => {
    // Saat istirahat siklusnya sudah tersimpan, jadi tidak perlu ditanya.
    if (s.phase === "focus" && !(await askConfirm("Selesai sekarang? Siklus ini belum habis waktunya.", "Ya, selesai", "fokus"))) return;
    void stop();
  };
  const embed = kindOf(s.music) === "youtube" ? youtubeEmbed(s.youtube ?? "") : "";
  const time = s.phase === "ready" ? "00:00" : mmss(s.until - now);
  const note = s.phase === "focus" ? "Fokus. Satu hal saja." : s.phase === "break" ? "Istirahat. Berdiri, minum, regangkan badan." : "Istirahat selesai. Siap lanjut?";

  // Satu wadah untuk kedua tampilan, supaya pemutar YouTube tidak dimuat ulang saat berpindah.
  return (
    <div
      role={covered ? "dialog" : undefined}
      aria-label="Pomodoro"
      className={
        covered
          ? `pt-safe pb-safe fixed inset-0 z-[54] flex flex-col items-center overflow-y-auto px-5 text-white print:hidden ${rest ? "bg-gradient-to-b from-emerald-700 to-emerald-950" : "bg-gradient-to-b from-brand to-[#1c0709]"}`
          : "fixed bottom-[172px] left-4 z-50 flex max-w-[calc(100vw-2rem)] flex-col items-start gap-2 print:hidden lg:bottom-6 lg:left-[284px]"
      }
    >
      {covered && (
        <div className="mt-auto w-full max-w-md pt-8 text-center">
          <p className="text-base font-semibold text-white/75">🍅 Siklus {s.cycle} · {s.preset}/{restOf(s.preset)}</p>
          <p role="timer" className="mt-1 text-[clamp(5rem,30vw,11rem)] leading-none font-extrabold tracking-tight tabular-nums">{time}</p>
          <p className="mt-2 text-lg text-white/85">{note}</p>
          <p className="mx-auto mt-3 line-clamp-2 text-2xl font-bold break-words">{s.label}</p>
        </div>
      )}
      {embed && <iframe ref={frame} src={embed} title="Pemutar YouTube" allow="autoplay; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" className={`shrink-0 rounded-2xl border-0 bg-black ${covered ? "mt-4 h-[200px] w-full max-w-md" : "h-[200px] w-[200px] shadow-lift"}`} />}
      {!sound && s.phase === "focus" && !["none", "youtube"].includes(kindOf(s.music)) && (
        <button type="button" data-no-busy onClick={resume} className={`rounded-full bg-white px-4 py-2 text-sm font-semibold text-heading shadow-lift ${covered ? "mt-4" : ""}`}>🔈 Nyalakan suara</button>
      )}
      {covered ? (
        <div className="mb-auto w-full max-w-md space-y-4 pt-6 pb-6">
          {rest && <button type="button" data-no-busy onClick={again} className="w-full rounded-2xl bg-white py-4 text-lg font-bold text-success">Mulai siklus {s.cycle + 1}</button>}
          <button type="button" data-no-busy onClick={() => void finish()} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-white/60 py-3.5 text-lg font-bold"><Square className="h-5 w-5" /> Selesai</button>
          {s.mode === "semi" && (
            <div>
              <p className="mb-2 text-center text-sm text-white/70">Semi fokus: yang ini tetap bisa dibuka</p>
              <div className="flex flex-wrap justify-center gap-2">
                {SEMI_PAGES.map((p) => <Link key={p.href} href={p.href} className="rounded-full bg-white/15 px-4 py-2 text-sm font-semibold">{p.emoji} {p.label}</Link>)}
              </div>
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2 text-sm font-semibold">
            <button type="button" data-no-busy aria-expanded={pickOpen} onClick={() => setPickOpen(!pickOpen)} className="rounded-full bg-white/15 px-4 py-2">🎵 Musik</button>
            {s.plus && <button type="button" data-no-busy onClick={() => put({ ...s, mode: s.mode === "semi" ? "penuh" : "semi" })} className="rounded-full bg-white/15 px-4 py-2">{s.mode === "semi" ? "Jadikan fokus penuh" : "Ubah ke semi fokus"}</button>}
          </div>
          {pickOpen && (
            <div className="space-y-3 rounded-3xl bg-white p-4 text-heading">
              <MusicPicker music={s.music} plus={s.plus} youtube={s.youtube ?? ""} onMusic={pick} onYoutube={(youtube) => { localStorage.setItem("eclub_pomodoro_youtube", youtube); put({ ...s, youtube }); }} />
              <label className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-muted" />
                <span className="sr-only">Volume</span>
                <input
                  type="range" min={0} max={1} step={0.05} value={s.volume} className="flex-1 accent-brand"
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    localStorage.setItem("eclub_pomodoro_volume", String(v));
                    setVolume(v);
                    put({ ...s, volume: v });
                  }}
                />
              </label>
              {!s.taskId && !s.planId && (
                <label className="block text-xs font-semibold text-muted">
                  Mengerjakan apa? (boleh dikosongkan)
                  <input className="input mt-1" maxLength={120} value={s.label} onChange={(e) => put({ ...s, label: e.target.value })} />
                </label>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className={`flex items-center gap-3 rounded-3xl py-2 pr-2 pl-5 text-white shadow-lift ${rest ? "bg-success" : "bg-brand"}`}>
          <span role="timer" className="text-3xl font-extrabold tabular-nums">{time}</span>
          <span className="text-xs leading-tight font-semibold text-white/80">{s.phase === "break" ? "istirahat" : `siklus ${s.cycle}`}</span>
          {rest && <button type="button" data-no-busy onClick={again} className="rounded-2xl bg-white px-3 py-2 text-sm font-bold text-success">Lanjut</button>}
          <button type="button" data-no-busy onClick={() => void finish()} className="rounded-2xl bg-white/20 px-3 py-2 text-sm font-bold">Selesai</button>
        </div>
      )}
    </div>
  );
}
