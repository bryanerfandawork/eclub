/**
 * Tantangan Tahunan (Ridha, 13 Des 2026): member memilih 1, 3, atau 5 tahun untuk mewujudkan satu mimpi.
 * Tersimpan di profiles.year_challenge (SQL 089). Gratis untuk semua.
 */
export const YEAR_OPTIONS = [
  { years: 1, label: "1 tahun", note: "Mimpi dekat. Fokus dan cepat." },
  { years: 3, label: "3 tahun", note: "Mimpi menengah. Bangun pelan-pelan." },
  { years: 5, label: "5 tahun", note: "Mimpi besar. Perjalanan panjang." },
] as const;

export type YearChallenge = { years: 1 | 3 | 5; dream_id: string; start: string };

export function parseYearChallenge(v: unknown): YearChallenge | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const years = Number(o.years);
  if (![1, 3, 5].includes(years) || typeof o.dream_id !== "string" || typeof o.start !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(o.start)) return null;
  return { years: years as 1 | 3 | 5, dream_id: o.dream_id, start: o.start };
}

export type YearView = {
  years: number;
  start: string;
  end: string;
  /** Tahun ke berapa sekarang (1..years). */
  yearNo: number;
  /** Waktu yang sudah berjalan 0–100. */
  timePct: number;
  daysLeft: number;
  /** Tonggak akhir tiap tahun. */
  marks: { year: number; date: string; passed: boolean }[];
};

function addYears(d: string, n: number) {
  const [y, m, dd] = d.split("-").map(Number);
  return `${y + n}-${String(m).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}

export function yearView(c: YearChallenge, today: string): YearView {
  const end = addYears(c.start, c.years);
  const t0 = Date.parse(`${c.start}T00:00:00Z`);
  const t1 = Date.parse(`${end}T00:00:00Z`);
  const now = Date.parse(`${today}T00:00:00Z`);
  const timePct = Math.max(0, Math.min(100, Math.round(((now - t0) / (t1 - t0)) * 100)));
  const marks = Array.from({ length: c.years }, (_, i) => {
    const date = addYears(c.start, i + 1);
    return { year: i + 1, date, passed: today >= date };
  });
  const yearNo = Math.min(c.years, marks.filter((m) => m.passed).length + 1);
  return { years: c.years, start: c.start, end, yearNo, timePct, daysLeft: Math.max(0, Math.round((t1 - now) / 86_400_000)), marks };
}
