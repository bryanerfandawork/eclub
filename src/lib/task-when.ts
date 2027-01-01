import { tanggalPendek } from "./format";

/**
 * Urutan tugas di Hari ini (Ridha, 2 Jan 2027): Terlewat, Hari ini, Akan datang. Satu aturan untuk daftar, 4 tombol, dan makanan Tumbu.
 * Yang menentukan deadline-nya. Tugas yang dijadwalkan dikerjakan hari ini tetap masuk Hari ini walau deadline-nya nanti.
 */
export type When = "late" | "today" | "next";

export const dateWhen = (date: string, today: string): When => (date < today ? "late" : date === today ? "today" : "next");

export function taskWhen(t: { plan_date: string; due_date: string | null; repeat_id?: string | null; repeat_date?: string | null }, today: string): When {
  if (t.repeat_id && (t.repeat_date ?? t.plan_date) < today) return "late";
  if (t.due_date && t.due_date < today) return "late";
  if (t.plan_date === today || t.due_date === today) return "today";
  // Sudah lewat hari mulainya, tetapi deadline-nya masih nanti: belum terlambat.
  return t.plan_date < today && !t.due_date ? "late" : "next";
}

/** "Hari ini" · "Besok" · "Sel, 5 Jan · 3 hari lagi" · "Rab, 30 Des · lewat 2 hari" */
export function whenText(date: string, today: string): string {
  const n = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  if (n === 0) return "Hari ini";
  if (n === 1) return "Besok";
  const d = tanggalPendek(date);
  return n > 0 ? `${d} · ${n} hari lagi` : `${d} · lewat ${-n} hari`;
}
