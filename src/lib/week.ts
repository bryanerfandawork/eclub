/** Hitungan minggu untuk Evaluasi (Senin sampai Minggu, WIB). Murni, dipakai di server dan browser. */
const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10);
/** 0 = Senin … 6 = Minggu. */
export const dowOf = (d: string) => (new Date(ms(d)).getUTCDay() + 6) % 7;
export const mondayOf = (d: string) => addDays(d, -dowOf(d));

/** Fokus yang ditulis Jumat sampai Minggu untuk minggu depan. Senin sampai Kamis untuk minggu ini. */
export const focusWeek = (d: string) => (dowOf(d) >= 4 ? addDays(mondayOf(d), 7) : mondayOf(d));

/** Minggu yang dievaluasi: selalu tujuh hari sebelum minggu fokusnya. */
export const reviewRange = (week: string) => ({ from: addDays(week, -7), to: addDays(week, -1) });

/** Waktunya evaluasi: hari Minggu, atau Senin dan Selasa bila Minggunya terlewat. */
export const isReviewDay = (d: string) => dowOf(d) === 6 || dowOf(d) <= 1;

export type ReviewRow = { id: string; week: string; win: string; fix: string; focus: string; mood: number; prev_ok: string | null; created_at: string };
export type WeekIdea = { text: string; why: string };
export type WeekNumber = { emoji: string; label: string; value: string; href: string };
export type ReviewData = { today: string; week: string; range: string; /** Fokus minggu yang baru lewat. */ prev: string | null; numbers: WeekNumber[]; ideas: WeekIdea[]; /** Evaluasi minggu ini yang sudah tersimpan. */ saved: ReviewRow | null };
export const PREV_OK = [
  ["ya", "Berhasil", "🎉"],
  ["sebagian", "Sebagian", "🙂"],
  ["belum", "Belum", "🌱"],
] as const;
