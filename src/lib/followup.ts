import { tanggalPendek } from "./format";

const daysBetween = (from: string, to: string) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000));

/** Tindak lanjut dari laporan tugas (SQL 120): langkah berikutnya untuk anggota lain atau diri sendiri. */
export type Followup = {
  id: string;
  workspace_id: string;
  task_id: string | null;
  task_title: string | null;
  title: string;
  assignee_id: string | null;
  due_date: string | null;
  done: boolean;
  done_at: string | null;
  done_by: string | null;
  created_by: string | null;
  created_at: string;
};
export type MyFollowup = Followup & { ws_name: string; by: string | null };
export type FollowupRow = { title: string; user: string; due: string };

/** on = bisa ditulis, locked = aktivitas ini belum Plus, off = SQL 120 belum dijalankan / aktivitas sendiri. */
export type FollowupMode = "on" | "locked" | "off";

export const FOLLOWUP_MAX = 20;
export const followupUrl = (f: Pick<Followup, "workspace_id" | "task_id">) => (f.task_id ? `/tim/${f.workspace_id}/tugas/${f.task_id}#tindak-lanjut` : `/tim/${f.workspace_id}?tab=tugas#tindak-lanjut`);

/** Isian dari form (JSON di input tersembunyi). Baris tanpa tulisan dilewati. */
export function readFollowupRows(raw: string): FollowupRow[] {
  try {
    const list = JSON.parse(raw || "[]");
    if (!Array.isArray(list)) return [];
    return list
      .slice(0, FOLLOWUP_MAX)
      .map((r) => ({ title: String(r?.title ?? "").trim().slice(0, 300), user: String(r?.user ?? ""), due: String(r?.due ?? "") }))
      .filter((r) => r.title);
  } catch {
    return [];
  }
}

/** Belum beres dulu: deadline terdekat di atas, tanpa deadline di bawahnya, yang sudah beres paling akhir. */
export const byFollowup = (a: Followup, b: Followup) =>
  Number(a.done) - Number(b.done) || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.created_at.localeCompare(b.created_at);

export const followupLate = (f: Pick<Followup, "done" | "due_date">, today: string) => !f.done && !!f.due_date && f.due_date < today;

export function dueText(f: Pick<Followup, "done" | "due_date">, today: string) {
  if (!f.due_date) return "tanpa deadline";
  if (followupLate(f, today)) return `⚠️ terlambat ${daysBetween(f.due_date, today)} hari`;
  return f.due_date === today && !f.done ? "⏰ deadline hari ini" : `⏰ deadline ${tanggalPendek(f.due_date)}`;
}

/**
 * Hari pengingat (dikirim sekali sehari, pagi): besok, hari ini, telat 1 & 3 hari, lalu tiap 7 hari sampai beres.
 * Tanpa deadline: tiap 7 hari sejak dibuat. null = hari ini tidak diingatkan.
 */
export function remindKind(f: Pick<Followup, "due_date">, createdDay: string, today: string): "soon" | "today" | "late" | "open" | null {
  if (!f.due_date) {
    const age = daysBetween(createdDay, today);
    return age > 0 && age % 7 === 0 ? "open" : null;
  }
  if (f.due_date === today) return "today";
  if (f.due_date > today) return daysBetween(today, f.due_date) === 1 ? "soon" : null;
  const late = daysBetween(f.due_date, today);
  return late === 1 || late === 3 || late % 7 === 0 ? "late" : null;
}
