/**
 * Musim (Ridha, 13 Des 2026): tiap 3 bulan ada musim baru dengan target dan hadiah poin.
 * Jalur biasa untuk semua member, jalur emas tambahan untuk Plus. Dihitung di SQL 089 (season_progress).
 */
export const SEASON_GOALS = { active: 45, full: 15, chests: 20 } as const;
export const SEASON_FREE = 100;
export const SEASON_GOLD = 150;

const NAMES = [
  { name: "Musim Tanam", emoji: "🌱", note: "Waktunya menanam kebiasaan baik." },
  { name: "Musim Tumbuh", emoji: "🌿", note: "Rawat terus, akarnya makin kuat." },
  { name: "Musim Berbunga", emoji: "🌸", note: "Hasil mulai terlihat. Jaga semangat." },
  { name: "Musim Panen", emoji: "🌾", note: "Tutup tahun dengan panen terbaik." },
];

export type SeasonInfo = { key: string; name: string; emoji: string; note: string; from: string; to: string; daysLeft: number; year: number; q: number };

/** Musim untuk tanggal YYYY-MM-DD (waktu Jakarta). */
export function seasonOf(day: string): SeasonInfo {
  const [y, m] = day.split("-").map(Number);
  const q = Math.floor((m - 1) / 3) + 1;
  const fromM = (q - 1) * 3 + 1;
  const from = `${y}-${String(fromM).padStart(2, "0")}-01`;
  const end = new Date(Date.UTC(y, fromM + 2, 0));
  const to = end.toISOString().slice(0, 10);
  const daysLeft = Math.max(0, Math.round((end.getTime() - Date.UTC(y, m - 1, Number(day.slice(8, 10)))) / 86_400_000));
  return { key: `${y}-Q${q}`, ...NAMES[q - 1], from, to, daysLeft, year: y, q };
}

export type SeasonProgress = { active: number; full: number; chests: number; free: boolean; gold: boolean };

export function seasonDone(p: SeasonProgress) {
  return p.active >= SEASON_GOALS.active && p.full >= SEASON_GOALS.full && p.chests >= SEASON_GOALS.chests;
}
