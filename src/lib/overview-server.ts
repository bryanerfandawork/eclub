import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { listCourses, type Course } from "./lms";
import { SEF_STEPS } from "./sef";
import { todayJakarta } from "./format";

export type NextLesson = { course: string; slug: string; lessonId: string; title: string; done: number; total: number };

/** Lesson berikutnya yang belum selesai, mengikuti urutan jenjang SEF (untuk baris "Lanjut belajar"). */
async function getNextLessonRaw(): Promise<NextLesson | null> {
  if (isDemoMode) return { course: "Fondasi Entrepreneur: Fase SURVIVE", slug: "fondasi-entrepreneur", lessonId: "l2", title: "Personal mapping untuk entrepreneur", done: 1, total: 3 };
  const courses = (await listCourses()).filter((c) => c.status === "published");
  if (!courses.length) return null;
  const rank = (c: Course) => {
    const i = SEF_STEPS.findIndex((s) => s.key === c.sef_step);
    return i < 0 ? 99 : i;
  };
  const ordered = [...courses].sort((a, b) => rank(a) - rank(b) || a.sort - b.sort);
  const supabase = await createClient();
  const { data: ls } = await supabase.from("lessons").select("id, course_id, title, sort").in("course_id", ordered.map((c) => c.id)).order("sort");
  const lessons = (ls ?? []) as { id: string; course_id: string; title: string; sort: number }[];
  if (!lessons.length) return null;
  const { data: prog } = await supabase.from("lesson_progress").select("lesson_id").in("lesson_id", lessons.map((l) => l.id));
  const done = new Set((prog ?? []).map((p) => p.lesson_id as string));
  // Kelas yang sudah dimulai didahulukan, supaya tidak loncat ke kelas lain.
  const started = ordered.filter((c) => lessons.some((l) => l.course_id === c.id && done.has(l.id)));
  for (const c of [...started, ...ordered]) {
    const mine = lessons.filter((l) => l.course_id === c.id);
    const next = mine.find((l) => !done.has(l.id));
    if (next) return { course: c.title, slug: c.slug, lessonId: next.id, title: next.title, done: mine.filter((l) => done.has(l.id)).length, total: mine.length };
  }
  return null;
}
export const getNextLesson = cache(getNextLessonRaw);

export type Review = { win: string; fix: string; focus: string; mood: number; created_at: string };

/** Rapor Mingguan terakhir yang diisi. */
async function getLastReviewRaw(): Promise<Review | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("assessment_results").select("answers, scores, created_at").eq("assessment_key", "weekly_review").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!data) return null;
  const a = (data.answers ?? {}) as Partial<Review>;
  return { win: a.win ?? "", fix: a.fix ?? "", focus: a.focus ?? "", mood: Number((data.scores as { mood?: number } | null)?.mood) || 3, created_at: data.created_at as string };
}
export const getLastReview = cache(getLastReviewRaw);

/**
 * Tren kekayaan bersih 6 bulan: simpan angka bulan ini (SQL 039), lalu baca 6 bulan terakhir.
 * Sebelum SQL 039 dijalankan, hasilnya hanya bulan ini (tanpa error).
 */
export async function getNetWorthTrend(net: number): Promise<{ month: string; net: number }[]> {
  const month = todayJakarta().slice(0, 7);
  if (isDemoMode) {
    const base = [0.78, 0.83, 0.86, 0.91, 0.95, 1];
    return base.map((f, i) => {
      const d = new Date(`${month}-01T00:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() - (5 - i));
      return { month: d.toISOString().slice(0, 7), net: Math.round(net * f) };
    });
  }
  const supabase = await createClient();
  await supabase.from("networth_snapshots").upsert({ month, net: Math.round(net), updated_at: new Date().toISOString() }, { onConflict: "user_id,month" });
  const { data, error } = await supabase.from("networth_snapshots").select("month, net").order("month", { ascending: false }).limit(6);
  if (error || !data?.length) return [{ month, net }];
  return (data as { month: string; net: number }[]).map((r) => ({ month: r.month, net: Number(r.net) })).reverse();
}
