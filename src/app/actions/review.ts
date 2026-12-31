"use server";

import { revalidatePath } from "next/cache";
import { todayJakarta } from "@/lib/format";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { focusWeek } from "@/lib/week";
import { getReviews } from "@/lib/week-server";
import type { FormState } from "./auth";

const clean = (v: unknown, max = 500) => String(v ?? "").trim().slice(0, max);

/** Satu evaluasi per minggu: simpan yang baru dulu, baru hapus yang lama. */
async function write(row: { win: string; fix: string; focus: string; prev_ok: string | null }, mood: number): Promise<FormState> {
  const week = focusWeek(todayJakarta());
  const supabase = await createClient();
  const old = (await getReviews()).filter((r) => r.week === week).map((r) => r.id);
  const { error } = await supabase.from("assessment_results").insert({ assessment_key: "weekly_review", answers: { ...row, week }, scores: mood ? { mood } : {} });
  if (error) return { error: "Gagal menyimpan. Coba lagi." };
  if (old.length) await supabase.from("assessment_results").delete().in("id", old);
  revalidatePath("/evaluasi");
  revalidatePath("/today");
  revalidatePath("/dashboard");
  return { message: "Fokus tersimpan ✓ Tampil di Hari ini setiap hari." };
}

/** Evaluasi mingguan (assessment_results, kunci weekly_review). Yang wajib hanya satu fokus. */
export async function saveReview(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: evaluasi belum bisa disimpan." };
  const focus = clean(fd.get("focus"), 160);
  if (!focus) return { error: "Pilih atau tulis satu fokus dulu." };
  const prev = clean(fd.get("prev_ok"), 10);
  const mood = Number(fd.get("mood"));
  return write({ win: clean(fd.get("win")), fix: clean(fd.get("fix")), focus, prev_ok: ["ya", "sebagian", "belum"].includes(prev) ? prev : null }, mood >= 1 && mood <= 5 ? Math.round(mood) : 0);
}

/** Saran Rapor AI dijadikan fokus. Isi evaluasi yang sudah ada tetap. */
export async function setFocus(text: string): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: fokus belum bisa disimpan." };
  const focus = clean(text, 160);
  if (!focus) return { error: "Fokusnya kosong." };
  const week = focusWeek(todayJakarta());
  const now = (await getReviews()).find((r) => r.week === week);
  return write({ win: now?.win ?? "", fix: now?.fix ?? "", focus, prev_ok: now?.prev_ok ?? null }, now?.mood ?? 0);
}
