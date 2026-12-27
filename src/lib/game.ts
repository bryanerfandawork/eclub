/**
 * Game tahap 2 (Ridha, 13 Des 2026): poin, level, misi harian, peti hadiah, Layar Mulai Hari.
 * Murni perhitungan (aman dipakai di server maupun klien). Data dibaca di lib/game-server.ts.
 *
 * Poin (dibuat lebih hemat mulai 21 Des 2026, Ridha: supaya menukar aksesori terasa bernilai):
 *  - 4 poin per jenis laporan harian per hari (rencana, kebiasaan, syukur, uang) = "makanan" Teman Tumbuh. (dulu 10)
 *  - +8 poin bila keempatnya lengkap dalam satu hari. (dulu 20)
 *  - Misi harian: 3 misi, masing-masing 5 poin saat hadiahnya diambil. Ketiganya beres: peti +10. (dulu 15 / 25)
 *  - Layar Mulai Hari (Plus): hadiah kejutan 2–10 poin sekali sehari. (dulu 5–30)
 *  - Poin laporan sebelum 21 Des tetap memakai tarif lama (SQL 101), jadi saldo lama tidak berkurang.
 * Poin nanti dipakai di Toko Avatar (tahap 3).
 */
import type { Feed, SnackKey } from "./avatar";

export const POINT_REPORT = 4;
export const POINT_FULL_DAY = 8;
export const POINT_MISSION = 5;
export const POINT_CHEST = 10;
/** Poin per camilan (aktivitas lain), diambil di Taman. Gratis 1 camilan/hari, Plus semua (fitur paket tumbu_camilan). */
export const POINT_SNACK = 2;
/** Tarif sebelum 21 Des 2026 (cadangan bila SQL 101 belum dijalankan). */
export const POINT_REPORT_OLD = 10;
export const POINT_FULL_DAY_OLD = 20;

/** Poin minimum untuk mencapai level n (level 1 = 0). 100, 300, 600, 1000, 1500, ... */
export const levelFloor = (n: number) => 50 * n * (n - 1);

export function levelOf(points: number) {
  let level = 1;
  while (points >= levelFloor(level + 1)) level++;
  const from = levelFloor(level);
  const to = levelFloor(level + 1);
  return { level, title: levelTitle(level), into: points - from, need: to - from, pct: Math.round(((points - from) / (to - from)) * 100) };
}

export function levelTitle(level: number) {
  if (level <= 2) return "Tunas";
  if (level <= 4) return "Bibit Tangguh";
  if (level <= 7) return "Pohon Muda";
  if (level <= 11) return "Pohon Rindang";
  return "Pohon Berbuah";
}

export type MissionKey = "rencana" | "kebiasaan" | "syukur" | "uang" | "lengkap";

export const MISSIONS: Record<MissionKey, { emoji: string; label: string; href: string }> = {
  rencana: { emoji: "✅", label: "Selesaikan 1 rencana", href: "/today#rencana" },
  kebiasaan: { emoji: "🔁", label: "Centang 1 kebiasaan", href: "/today#kebiasaan" },
  syukur: { emoji: "🙏", label: "Tulis 1 syukur", href: "/kebiasaan" },
  uang: { emoji: "💸", label: "Lapor keuangan hari ini", href: "/today#keuangan" },
  lengkap: { emoji: "🍱", label: "Isi 4 laporan lengkap", href: "/today" },
};

/** Pola tetap per hari (Senin = 0). Sabtu & Minggu ada misi "makan lengkap". */
const PATTERN: MissionKey[][] = [
  ["rencana", "kebiasaan", "uang"],
  ["rencana", "syukur", "uang"],
  ["kebiasaan", "syukur", "uang"],
  ["rencana", "kebiasaan", "syukur"],
  ["rencana", "syukur", "uang"],
  ["kebiasaan", "syukur", "lengkap"],
  ["rencana", "syukur", "lengkap"],
];

/** 0 = Senin ... 6 = Minggu, untuk tanggal YYYY-MM-DD. */
export const weekdayMon = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

export const missionsOf = (day: string) => PATTERN[weekdayMon(day)];

export function missionDone(key: MissionKey, feed: Feed) {
  return key === "lengkap" ? feed.rencana && feed.kebiasaan && feed.syukur && feed.uang : feed[key];
}

/** Tema Layar Mulai Hari, tetap per hari (Senin = 0). Jumat: kartu emas ajak teman (GoldInvite, tahap 3). */
export const DAY_THEMES = [
  { emoji: "🚀", title: "Senin: minggu baru, semangat baru", line: "Tulis satu rencana penting minggu ini, lalu centang yang pertama hari ini." },
  { emoji: "🌱", title: "Selasa: hari bertumbuh", line: "Satu langkah kecil hari ini lebih baik dari rencana besar yang ditunda." },
  { emoji: "🗺️", title: "Rabu: cek arah mimpi", line: "Tengah minggu. Lihat lagi mimpi Anda, langkah mana yang bisa maju hari ini?" },
  { emoji: "🙏", title: "Kamis: hari syukur", line: "Tulis satu hal yang disyukuri. Hati yang lapang membuat langkah lebih ringan." },
  { emoji: "🤝", title: "Jumat berbagi", line: "Hari yang baik untuk berbagi. Ajak satu teman tumbuh bersama di EClub." },
  { emoji: "📚", title: "Sabtu: hari belajar", line: "Luangkan 10 menit untuk satu pelajaran. Ilmu adalah modal yang tidak habis." },
  { emoji: "🏆", title: "Minggu: hari rapor", line: "Lihat minggu Anda: apa yang berhasil, apa yang diperbaiki. Lalu istirahat yang cukup." },
] as const;

/** Hadiah kejutan Layar Mulai Hari: 2–10 poin, tetap untuk satu orang di satu hari (tidak bisa diulang-ulang). */
export function morningGift(userId: string, day: string) {
  let h = 2166136261;
  for (const ch of userId + day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 2 + 2 * (Math.abs(h) % 5);
}

export type MissionState = { key: MissionKey; done: boolean; claimed: boolean };

/** state: kosong = belum, ambil = poin siap diambil, beres = sudah (atau poinnya masuk dari tempat lain), kunci = jatah Gratis hari ini habis. */
export type SnackState = { key: SnackKey; state: "kosong" | "ambil" | "beres" | "kunci" };

export type GameState = {
  /** false = SQL 082 belum dijalankan: poin & misi disembunyikan. */
  ready: boolean;
  points: number;
  /** Seumur akun: jumlah laporan & hari lengkap (untuk lencana). */
  reports: number;
  fullDays: number;
  level: ReturnType<typeof levelOf>;
  missions: MissionState[];
  /** null = SQL 147 belum dijalankan. */
  snacks: SnackState[] | null;
  chestClaimed: boolean;
  /** Layar Mulai Hari: boleh tampil (Plus + tidak dimatikan) dan hadiahnya sudah diambil? */
  startScreen: boolean;
  startAllowed: boolean;
  giftClaimed: boolean;
  gift: number;
  day: string;
};
