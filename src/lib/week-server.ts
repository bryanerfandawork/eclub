import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { rupiah, todayJakarta } from "./format";
import { isEntrusted, isFlow, setEffect } from "./finance";
import { getBooks, getPockets, pocketTxs } from "./finance-server";
import { getDailyRange, getDreams } from "./data";
import { mainDream } from "./dream-daily";
import { getDreamFocus } from "./dream-daily-server";
import { getChallenges } from "./challenge-server";
import { getMe } from "./me";
import { getPomodoros } from "./pomodoro-server";
import { fmtDurShort } from "./worktime";
import { buildNotes } from "./income-notes";
import { personalIds } from "./income-notes-server";
import { getTargetsNow } from "./target-server";
import { addDays, focusWeek, isReviewDay, mondayOf, reviewRange, type ReviewData, type ReviewRow, type WeekIdea, type WeekNumber } from "./week";

const jkt = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });

/** Evaluasi terakhir (assessment_results "weekly_review"). Baris lama tanpa `week` dihitung dari tanggal isinya. */
export const getReviews = cache(async (): Promise<ReviewRow[]> => {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("assessment_results").select("id, answers, scores, created_at").eq("assessment_key", "weekly_review").order("created_at", { ascending: false }).limit(8);
  return (data ?? []).map((r) => {
    const a = (r.answers ?? {}) as Partial<ReviewRow>;
    return { id: r.id as string, week: a.week ?? focusWeek(jkt(r.created_at as string)), win: a.win ?? "", fix: a.fix ?? "", focus: a.focus ?? "", mood: Number((r.scores as { mood?: number } | null)?.mood) || 0, prev_ok: a.prev_ok ?? null, created_at: r.created_at as string };
  });
});

/** Fokus yang berlaku hari ini, dan apakah sekarang waktunya evaluasi. */
export const getWeekState = cache(async (): Promise<{ focus: ReviewRow | null; due: boolean }> => {
  const today = todayJakarta();
  const reviews = await getReviews();
  // Yang baru ditulis untuk minggu depan langsung tampil, supaya tidak terasa hilang sampai Senin.
  const of = (week: string) => reviews.find((r) => r.week === week && r.focus) ?? null;
  return { focus: of(focusWeek(today)) ?? of(mondayOf(today)), due: isReviewDay(today) && !reviews.some((r) => r.week === focusWeek(today)) };
});

/** Isi pop-up evaluasi: angka seminggu sudah terisi, member tinggal memilih satu fokus. */
export async function getReviewData(): Promise<ReviewData> {
  const today = todayJakarta();
  const week = focusWeek(today);
  const { from, to } = reviewRange(week);
  const end = to > today ? today : to;
  const until = addDays(end, 1);
  const base = { today, week, range: `${short(from)} sampai ${short(to)}` };
  const me = await getMe();
  if (isDemoMode || !me.user) return { ...base, prev: null, numbers: [], ideas: [], saved: null };
  const supabase = await createClient();
  const stamp = (d: string) => `${d}T00:00:00+07:00`;
  const [reviews, ids, books, pockets, daily, team, funds, dreams, targets, chosen, habitLogs, challenges, pomos, lessons] = await Promise.all([
    getReviews(),
    personalIds(),
    getBooks(),
    getPockets(),
    getDailyRange(from, end),
    supabase.from("ws_tasks").select("id", { count: "exact", head: true }).eq("assignee_id", me.user.id).eq("status", "done").gte("done_at", stamp(from)).lt("done_at", stamp(until)),
    supabase.from("fin_dream_funds").select("amount").eq("user_id", me.user.id).eq("kind", "save").gte("created_at", stamp(from)).lt("created_at", stamp(until)).limit(1000),
    getDreams(),
    getTargetsNow().catch(() => []),
    getDreamFocus(),
    supabase.from("habit_logs").select("log_date").eq("user_id", me.user.id).gte("log_date", from).lte("log_date", end).limit(1000),
    getChallenges().catch(() => null),
    getPomodoros({ userId: me.user.id, from, to: end }).catch(() => null),
    supabase.from("lesson_progress").select("lesson_id", { count: "exact", head: true }).eq("user_id", me.user.id).gte("completed_at", stamp(from)).lt("completed_at", stamp(until)),
  ]);
  const mine = new Set(books.filter((b) => b.mine && b.kind === "business" && !isEntrusted(b)).map((b) => b.id));
  const shopIds = pockets.filter((p) => p.book_id && mine.has(p.book_id)).map((p) => p.id);
  const [own, biz] = await Promise.all([pocketTxs(ids, from, until), shopIds.length ? pocketTxs(shopIds, from, until) : []]);

  // Minggu bisa melewati pergantian bulan: jumlahkan kedua bulannya.
  const parts = buildNotes(own, new Set(ids), [...new Set([from.slice(0, 7), end.slice(0, 7)])], []);
  const income = parts.reduce((n, p) => n + p.income, 0);
  const expense = parts.reduce((n, p) => n + p.expense, 0);
  const cat = new Map<string, { label: string; amount: number }>();
  for (const x of parts.flatMap((p) => p.out)) cat.set(x.key, { label: x.label, amount: (cat.get(x.key)?.amount ?? 0) + x.amount });
  const top = [...cat.values()].sort((a, b) => b.amount - a.amount)[0];
  const shopSet = new Set(shopIds);
  const omzet = biz.filter((t) => t.kind === "in" && isFlow(t.category) && setEffect(t, shopSet) > 0).reduce((n, t) => n + t.amount, 0);
  const saved = ((funds.data ?? []) as { amount: number }[]).reduce((n, r) => n + Number(r.amount), 0);
  const plans = daily.filter((d) => d.status !== "closed");
  const open = plans.filter((d) => !d.done).length;
  const done = plans.length - open + (team.count ?? 0);

  const steps = plans.filter((d) => d.dream_id && d.done).length;

  // Dihitung per hari, jadi kebiasaan yang berasal dari tantangan tidak terhitung dua kali.
  const habitDays = new Set(((habitLogs.data ?? []) as { log_date: string }[]).map((h) => h.log_date));
  for (const c of challenges?.items ?? []) for (const [d, l] of Object.entries(c.logs)) if (l.done && d >= from && d <= end) habitDays.add(d);
  const focusSec = (pomos ?? []).reduce((n, p) => n + p.seconds, 0);
  const learned = lessons.count ?? 0;

  const numbers: WeekNumber[] = [
    { emoji: "💰", label: "Uang masuk", value: rupiah(income), href: "/keuangan" },
    { emoji: "💸", label: "Uang keluar", value: rupiah(expense), href: "/keuangan" },
    ...(omzet > 0 ? [{ emoji: "🛒", label: "Masuk ke usaha", value: rupiah(omzet), href: "/keuangan?w=business" }] : []),
    { emoji: "✅", label: "Tugas selesai", value: `${done}`, href: "/today" },
    ...(steps > 0 ? [{ emoji: "👣", label: "Langkah untuk mimpi", value: `${steps}`, href: "/today#mimpi" }] : []),
    ...(habitDays.size > 0 ? [{ emoji: "🌱", label: "Kebiasaan dijalankan", value: `${habitDays.size} hari`, href: "/tantangan" }] : []),
    ...(focusSec >= 60 ? [{ emoji: "🍅", label: "Waktu fokus", value: fmtDurShort(focusSec), href: "/fokus" }] : []),
    ...(learned > 0 ? [{ emoji: "🎓", label: "Pelajaran selesai", value: `${learned}`, href: "/learn" }] : []),
    { emoji: "✨", label: "Ditabung untuk mimpi", value: rupiah(saved), href: "/goals" },
  ];

  // Saran fokus dari catatan sendiri (tanpa AI), paling banyak 3.
  const ideas: WeekIdea[] = [];
  const behind = targets.filter((n) => !n.done && !n.managed).sort((a, b) => a.pct - b.pct)[0];
  if (behind) ideas.push(behind.t.kind === "sell" ? { text: `Jual ${behind.t.units} ${behind.t.product} setiap hari`, why: "Dari target jualan Anda" } : { text: `Kejar target ${behind.t.product}`, why: `Baru ${behind.pct}%, perlu ${rupiah(behind.perDayLeft)} per hari` });
  // Mimpi utama belum bergerak seminggu: langkah kecilnya ditawarkan jadi fokus.
  const main = mainDream(dreams, chosen.focus?.dream_id);
  if (main && !plans.some((d) => d.dream_id === main.id && d.done)) ideas.push({ text: `1 langkah kecil setiap hari untuk ${main.title}`, why: "Seminggu ini belum ada langkahnya" });
  if (own.length < 5) ideas.push({ text: "Catat uang masuk dan keluar setiap hari", why: own.length ? `Baru ${own.length} catatan dalam seminggu` : "Belum ada catatan dalam seminggu" });
  else if (top && expense > income) ideas.push({ text: `Hemat ${top.label.toLowerCase()}`, why: `Paling banyak keluar: ${rupiah(top.amount)}` });
  const dream = mainDream(dreams.filter((d) => d.target_amount && d.saved_amount < d.target_amount), chosen.focus?.dream_id);
  if (dream && saved <= 0) ideas.push({ text: `Sisihkan uang untuk ${dream.title}`, why: "Seminggu ini belum ada yang ditabung" });
  if (open >= 2) ideas.push({ text: `Bereskan ${open} rencana yang tertunda`, why: "Belum selesai dalam seminggu" });
  if (top && expense <= income && ideas.length < 3) ideas.push({ text: `Hemat ${top.label.toLowerCase()}`, why: `Paling banyak keluar: ${rupiah(top.amount)}` });

  return { ...base, prev: reviews.find((r) => r.week === from)?.focus || null, numbers, ideas: ideas.slice(0, 3).map((i) => ({ ...i, text: i.text.slice(0, 160) })), saved: reviews.find((r) => r.week === week) ?? null };
}
