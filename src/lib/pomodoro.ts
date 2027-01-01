/** Pomodoro (SQL 180): bagian yang aman dipakai di server maupun klien. */
export type Preset = 25 | 50;
export const PRESETS: { key: Preset; label: string; rest: number; plus: boolean }[] = [
  { key: 25, label: "25 menit fokus, 5 istirahat", rest: 5, plus: false },
  { key: 50, label: "50 menit fokus, 10 istirahat", rest: 10, plus: true },
];
export const restOf = (p: Preset) => (p === 50 ? 10 : 5);

export type Music = "none" | "rain" | "waves" | "forest" | "lofi" | "upbeat";
export const MUSICS: { key: Music; label: string; emoji: string; plus: boolean }[] = [
  { key: "rain", label: "Hujan", emoji: "🌧️", plus: false },
  { key: "none", label: "Tanpa musik", emoji: "🔕", plus: false },
  { key: "lofi", label: "Lofi", emoji: "🎧", plus: true },
  { key: "upbeat", label: "Up-beat", emoji: "⚡", plus: true },
  { key: "waves", label: "Ombak", emoji: "🌊", plus: true },
  { key: "forest", label: "Hutan", emoji: "🌿", plus: true },
];

export type Pomodoro = {
  id: string;
  user_id: string;
  task_id: string | null;
  workspace_id: string | null;
  shift_id: string | null;
  plan_id: string | null;
  label: string;
  preset: Preset;
  started_at: string;
  ended_at: string;
  seconds: number;
  complete: boolean;
};

/** Yang diminta saat memulai dari tombol di halaman. */
export type PomodoroStart = { taskId: string | null; planId?: string | null; shift: boolean; label: string; preset: Preset; music: Music };

/*
 * Jembatan antara tombol di halaman dan pemutar yang selalu hidup di AppShell.
 * Pemutar mendaftarkan diri; tombol Selesai shift menunggu siklusnya tersimpan dulu.
 */
type Player = { start: (s: PomodoroStart) => void; stop: () => Promise<void> };
let player: Player | null = null;
export const registerPlayer = (p: Player | null) => {
  player = p;
};
export const startPomodoro = (s: PomodoroStart) => player?.start(s);
export const stopPomodoro = () => player?.stop() ?? Promise.resolve();
