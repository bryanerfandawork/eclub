/** Pomodoro (SQL 180): bagian yang aman dipakai di server maupun klien. */
export type Preset = 25 | 50;
export const PRESETS: { key: Preset; label: string; rest: number; plus: boolean }[] = [
  { key: 25, label: "25 menit fokus, 5 istirahat", rest: 5, plus: false },
  { key: 50, label: "50 menit fokus, 10 istirahat", rest: 10, plus: true },
];
export const restOf = (p: Preset) => (p === 50 ? 10 : 5);

export type Kind = "none" | "rain" | "waves" | "forest" | "lofi" | "gamelan" | "popdut" | "upbeat" | "youtube";
/** "rain", "lofi:3" (lagu ke-4), atau "lofi:all" (bergantian). */
export type Music = string;

const moods = ["Pagi tenang", "Kopi hangat", "Meja kerja", "Sore teduh", "Lampu kota", "Jendela hujan"];
/** Daftar lagu tiap jenis. Urutannya menentukan bunyinya, jadi lagu baru ditambah di belakang. */
export const TRACKS: Partial<Record<Kind, string[]>> = {
  lofi: [1, 2, 3, 4].flatMap((n) => moods.map((m) => `${m} ${n}`)),
  gamelan: ["Pendopo pagi", "Sawah hijau", "Sekar taman", "Air mengalir", "Candi senja", "Bulan purnama", "Kebun teh", "Angin gunung"],
  popdut: ["Semangat pagi", "Goyang packing", "Pasar ramai", "Gas terus", "Kirim pesanan", "Panen raya", "Lembur asyik", "Cuan mengalir"],
  upbeat: ["Melaju", "Terang", "Tancap", "Naik level", "Lari pagi", "Garis akhir"],
};

export const MUSICS: { key: Kind; label: string; emoji: string; plus: boolean }[] = [
  { key: "rain", label: "Hujan", emoji: "🌧️", plus: false },
  { key: "none", label: "Tanpa musik", emoji: "🔕", plus: false },
  { key: "lofi", label: "Lofi", emoji: "🎧", plus: false },
  { key: "gamelan", label: "Gamelan", emoji: "🔔", plus: false },
  { key: "popdut", label: "Popdut", emoji: "🥁", plus: false },
  { key: "upbeat", label: "Up-beat", emoji: "⚡", plus: true },
  { key: "waves", label: "Ombak", emoji: "🌊", plus: true },
  { key: "forest", label: "Hutan", emoji: "🌿", plus: true },
  { key: "youtube", label: "YouTube", emoji: "▶️", plus: true },
];
export const kindOf = (m: Music) => m.split(":")[0] as Kind;
export const trackOf = (m: Music): number | "all" => {
  const t = m.split(":")[1];
  return t === undefined || t === "all" ? "all" : Number(t) || 0;
};
/** Musik yang boleh dipakai. Gratis: hujan dan satu lagu lofi, gamelan, serta popdut. */
export function allowedMusic(m: Music, plus: boolean): Music {
  const x = MUSICS.find((y) => y.key === kindOf(m));
  if (!x || (x.plus && !plus)) return plus ? "lofi:all" : "rain";
  return TRACKS[x.key] ? `${x.key}:${plus ? trackOf(m) : 0}` : x.key;
}

/** Fokus penuh = hanya timer. Semi = menu kerja tetap bisa dibuka (Plus). */
export type Mode = "penuh" | "semi";
export const SEMI_PAGES = [
  { href: "/today", label: "Hari ini", emoji: "✅" },
  { href: "/tim", label: "Aktivitas", emoji: "📁" },
  { href: "/keuangan", label: "Keuangan", emoji: "💰" },
  { href: "/bisnis/kasir", label: "Kasir", emoji: "🧾" },
  { href: "/shift", label: "Shift", emoji: "🕘" },
];
export const semiAllowed = (path: string) => SEMI_PAGES.some((p) => path === p.href || path.startsWith(p.href + "/"));

/** Alamat pemutar resmi YouTube dari link video atau playlist. "" = bukan link YouTube. */
export function youtubeEmbed(link: string): string {
  let u: URL;
  try {
    u = new URL(link.trim());
  } catch {
    return "";
  }
  if (!/^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)$/.test(u.hostname)) return "";
  const id = u.hostname === "youtu.be" ? u.pathname.slice(1) : (u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1] ?? "");
  const list = u.searchParams.get("list") ?? "";
  const ok = /^[\w-]{6,64}$/;
  const q = "autoplay=1&playsinline=1&enablejsapi=1&rel=0&loop=1";
  if (ok.test(id)) return `https://www.youtube-nocookie.com/embed/${id}?${q}&${ok.test(list) ? `list=${list}` : `playlist=${id}`}`;
  return ok.test(list) ? `https://www.youtube-nocookie.com/embed/videoseries?list=${list}&${q}` : "";
}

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
export type PomodoroStart = { taskId: string | null; planId?: string | null; shift: boolean; label: string; preset: Preset; music: Music; mode: Mode; youtube?: string };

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
