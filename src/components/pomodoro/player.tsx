"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Square, Volume2 } from "lucide-react";
import { saveCycle, stillWorking, type CycleInput } from "@/app/actions/pomodoro";
import { toast } from "@/components/toast";
import { MUSICS, registerPlayer, restOf, type Music, type PomodoroStart } from "@/lib/pomodoro";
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
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(true);
  const cur = useRef<Session | null>(null);
  const router = useRouter();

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
    setOpen(false);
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
      put(saved);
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
  const pick = (music: Music) => {
    put({ ...s, music });
    unlockAudio(s.volume);
    if (s.phase === "focus") playMusic(music);
  };

  return (
    <div className="fixed bottom-[172px] left-4 z-50 print:hidden lg:bottom-6 lg:left-[284px]">
      {open && (
        <div className="mb-2 w-[min(20rem,calc(100vw-2rem))] animate-rise space-y-3 rounded-3xl border border-line bg-white p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-heading">🍅 Siklus {s.cycle} · {s.preset}/{restOf(s.preset)}</p>
            <button type="button" data-no-busy onClick={() => setOpen(false)} aria-label="Tutup"><ChevronDown className="h-5 w-5 text-muted" /></button>
          </div>
          <p className={`text-center text-5xl font-extrabold tabular-nums ${rest ? "text-success" : "text-heading"}`}>{s.phase === "ready" ? "00:00" : mmss(s.until - now)}</p>
          <p className="text-center text-sm text-muted">{s.phase === "focus" ? "Fokus. Satu hal saja." : s.phase === "break" ? "Istirahat. Berdiri, minum, regangkan badan." : "Istirahat selesai. Siap lanjut?"}</p>
          <label className="block text-xs font-semibold text-muted">
            Mengerjakan apa
            <input className="input mt-1" maxLength={120} value={s.label} disabled={!!s.taskId || !!s.planId} onChange={(e) => put({ ...s, label: e.target.value })} />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {MUSICS.filter((m) => !m.plus || s.plus).map((m) => (
              <button key={m.key} type="button" data-no-busy onClick={() => pick(m.key)} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${s.music === m.key ? "border-brand bg-brand text-white" : "border-line text-heading"}`}>
                {m.emoji} {m.label}
              </button>
            ))}
          </div>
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
          <div className="flex gap-2">
            {rest && <button type="button" data-no-busy onClick={again} className="btn-start flex-1">Mulai siklus {s.cycle + 1}</button>}
            <button type="button" data-no-busy onClick={() => void stop()} className="btn-ghost flex-1"><Square className="h-4 w-4" /> Akhiri pomodoro</button>
          </div>
        </div>
      )}
      <div className="flex items-center gap-2">
        <button type="button" data-no-busy onClick={() => setOpen(!open)} aria-expanded={open} className={`flex items-center gap-2 rounded-full px-4 py-2.5 font-bold text-white shadow-lift ${rest ? "bg-success" : "bg-brand"}`}>
          🍅 <span className="tabular-nums">{s.phase === "ready" ? "Lanjut?" : mmss(s.until - now)}</span>
          <span className="text-xs font-semibold text-white/80">{s.phase === "break" ? "istirahat" : `ke-${s.cycle}`}</span>
        </button>
        {!sound && s.phase === "focus" && s.music !== "none" && (
          <button type="button" data-no-busy onClick={resume} className="rounded-full border border-line bg-white px-3 py-2 text-xs font-semibold text-heading shadow-lift">🔈 Nyalakan suara</button>
        )}
      </div>
    </div>
  );
}

