import { isEmergency, type Dream } from "./types";

/**
 * Mimpi setiap hari (Ridha, 1 Jan 2027): orang sibuk tetap bergerak ke mimpinya lewat satu langkah kecil dan sedikit uang per hari.
 * Hitungan murni, dipakai di server dan browser. Dasar risetnya ada di docs/HANDOFF.md "Mimpi setiap hari".
 */
export const MOMENTS = {
  pagi: { label: "Pagi sebelum kerja", short: "Pagi", emoji: "🌤️", at: 8 * 60 },
  siang: { label: "Jam istirahat siang", short: "Siang", emoji: "☀️", at: 12 * 60 + 30 },
  sore: { label: "Sore selesai kerja", short: "Sore", emoji: "🌇", at: 17 * 60 },
  malam: { label: "Malam sebelum tidur", short: "Malam", emoji: "🌙", at: 20 * 60 + 30 },
} as const;
export type Moment = keyof typeof MOMENTS;
export const MOMENT_KEYS = Object.keys(MOMENTS) as Moment[];
export const isMoment = (v: unknown): v is Moment => typeof v === "string" && Object.hasOwn(MOMENTS, v);
export const jam = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}.${String(min % 60).padStart(2, "0")}`;

export type DreamFocus = { dream_id: string; moment: Moment | null; amount: number | null; remind: boolean };

/** Mimpi utama: pilihan member. Belum memilih = yang tanggalnya paling dekat. Dana darurat hanya bila tidak ada mimpi lain. */
export function mainDream(dreams: Dream[], focusId?: string | null): Dream | null {
  const active = dreams.filter((d) => d.status === "active");
  const picked = active.find((d) => d.id === focusId);
  if (picked) return picked;
  return [...active].sort((a, b) => Number(isEmergency(a)) - Number(isEmergency(b)) || (a.target_date ?? "9999").localeCompare(b.target_date ?? "9999") || a.created_at.localeCompare(b.created_at))[0] ?? null;
}

const up = (n: number, to: number) => Math.ceil(n / to) * to;

/** Uang per hari supaya target tercapai tepat waktu. null = belum ada dana atau tanggalnya, atau tanggalnya sudah lewat. */
export function perDay(d: Pick<Dream, "target_amount" | "saved_amount" | "target_date">, today: string): number | null {
  if (!d.target_amount || !d.target_date) return null;
  const left = d.target_amount - d.saved_amount;
  const days = Math.round((Date.parse(`${d.target_date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  return left > 0 && days > 0 ? up(left / days, 1000) : null;
}

/** Pilihan uang kecil: mulai dari yang ringan, paling banyak sesuai hitungan target. */
export function smallAmounts(need: number | null, own: number | null, left: number): number[] {
  const list = [own || 0, 5_000, 10_000, 20_000, need ?? 50_000].filter((n) => n > 0).map((n) => Math.min(n, left));
  return [...new Set(list)].filter((n) => n > 0).sort((a, b) => a - b);
}

/** Saat uang masuk: bagian kecil yang ditawarkan untuk mimpi. */
export function shares(income: number, left: number): { pct: number; amount: number }[] {
  const seen = new Set<number>();
  return [5, 10, 20]
    .map((pct) => ({ pct, amount: Math.min(left, Math.floor((income * pct) / 100 / 500) * 500) }))
    .filter((s) => s.amount >= 1000 && !seen.has(s.amount) && !!seen.add(s.amount));
}

/** "1 langkah dan Rp10.000". Kosong = belum ada. */
export function closerText(steps: number, saved: number): string {
  return [steps > 0 && `${steps} langkah`, saved > 0 && `Rp${saved.toLocaleString("id-ID")}`].filter(Boolean).join(" dan ");
}
