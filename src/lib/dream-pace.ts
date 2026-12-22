/**
 * Tempo satu mimpi: waktu yang sudah berjalan dibanding dana yang terkumpul. Murni perhitungan.
 *
 * Menggantikan Tantangan Tahunan (dihapus 22 Des 2026, Ridha: hampir sama dengan Tantangan). Pilihan 1/3/5 tahun yang sudah
 * tersimpan di profiles.year_challenge (SQL 089) TIDAK dihapus: dipakai sebagai tanggal mulai, dan sebagai saran tanggal bila mimpinya belum bertanggal.
 */
export type YearChallenge = { years: 1 | 3 | 5; dream_id: string; start: string };

export function parseYearChallenge(v: unknown): YearChallenge | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const years = Number(o.years);
  if (![1, 3, 5].includes(years) || typeof o.dream_id !== "string" || typeof o.start !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(o.start)) return null;
  return { years: years as 1 | 3 | 5, dream_id: o.dream_id, start: o.start };
}

export function yearEnd(c: YearChallenge) {
  const [y, m, d] = c.start.split("-").map(Number);
  return new Date(Date.UTC(y + c.years, m - 1, d)).toISOString().slice(0, 10);
}

export type DreamPace = { start: string; end: string; timePct: number; fundPct: number; daysLeft: number; /** Dana tertinggal jelas dari waktu (minimal 10 poin, setelah 2 pekan). */ behind: boolean };

export function dreamPace(d: { target: number | null; saved: number; targetDate: string | null; created: string }, year: YearChallenge | null, today: string): DreamPace | null {
  const start = year?.start ?? d.created.slice(0, 10);
  const end = d.targetDate ?? (year ? yearEnd(year) : null);
  if (!end || !d.target || end <= start) return null;
  const [t0, t1, now] = [start, end, today].map((x) => Date.parse(`${x}T00:00:00Z`));
  const timePct = Math.max(0, Math.min(100, Math.round(((now - t0) / (t1 - t0)) * 100)));
  const fundPct = Math.min(100, Math.round((d.saved / d.target) * 100));
  return { start, end, timePct, fundPct, daysLeft: Math.max(0, Math.round((t1 - now) / 86_400_000)), behind: now - t0 >= 14 * 86_400_000 && timePct - fundPct >= 10 };
}
