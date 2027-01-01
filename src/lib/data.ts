import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { demoActions, demoDaily, demoDreams, demoLifePlan, demoProfile, demoWheel } from "./demo";
import type { DailyAction, Dream, DreamAction, LifePlan, Profile, WheelAssessment } from "./types";
import { FOODS, MEAL_DAYS, ownMoney, SNACKS, isSnack, type MealKey, type Meals } from "./avatar";
import { todayJakarta } from "./format";
import { getMe } from "./me";
import { computeConsistency, type Consistency } from "./consistency";

export const getProfile = cache(async (): Promise<Profile & { email: string }> => {
  if (isDemoMode) return { ...demoProfile, email: "demo@eclub.id" };
  const { user, row: data } = await getMe();
  if (!user) redirect("/masuk");
  return {
    id: user.id,
    full_name: data?.full_name ?? user.full_name ?? null,
    segment: data?.segment ?? null,
    success_definition: data?.success_definition ?? null,
    email: user.email ?? "",
  };
});

async function getDreamsRaw(): Promise<Dream[]> {
  if (isDemoMode) return demoDreams;
  const supabase = await createClient();
  const { data } = await supabase.from("dreams").select("*").order("created_at", { ascending: false });
  return (data ?? []).map(normalizeDream);
}

export async function getDream(id: string): Promise<{ dream: Dream; actions: DreamAction[] } | null> {
  if (isDemoMode) {
    const dream = demoDreams.find((d) => d.id === id);
    return dream ? { dream, actions: demoActions.filter((a) => a.dream_id === id) } : null;
  }
  const supabase = await createClient();
  const { data: dream } = await supabase.from("dreams").select("*").eq("id", id).maybeSingle();
  if (!dream) return null;
  const { data: actions } = await supabase
    .from("dream_actions")
    .select("*")
    .eq("dream_id", id)
    .order("created_at", { ascending: true });
  return { dream: normalizeDream(dream), actions: (actions ?? []) as DreamAction[] };
}

async function getOpenActionsRaw(limit = 5): Promise<(DreamAction & { dream_title: string })[]> {
  if (isDemoMode) {
    return demoActions
      .filter((a) => !a.done)
      .slice(0, limit)
      .map((a) => ({ ...a, dream_title: demoDreams.find((d) => d.id === a.dream_id)?.title ?? "" }));
  }
  const supabase = await createClient();
  const { data } = await supabase
    .from("dream_actions")
    .select("*, dreams(title)")
    .eq("done", false)
    .order("created_at", { ascending: true })
    .limit(limit);
  return (data ?? []).map((a) => ({
    ...(a as DreamAction),
    dream_title: (a as { dreams?: { title?: string } }).dreams?.title ?? "",
  }));
}

// Supabase mengembalikan kolom numeric sebagai string.
function normalizeDream(d: Record<string, unknown>): Dream {
  return {
    ...(d as Dream),
    target_amount: d.target_amount == null ? null : Number(d.target_amount),
    saved_amount: Number(d.saved_amount ?? 0),
  };
}

export async function getWheelHistory(limit = 6): Promise<WheelAssessment[]> {
  if (isDemoMode) return demoWheel.slice(0, limit);
  const supabase = await createClient();
  const { data } = await supabase
    .from("wheel_assessments")
    .select("id, scores, note, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as WheelAssessment[];
}

/** Aksi harian dalam rentang tanggal (inklusif), terbaru dulu. */
async function getDailyRangeRaw(from: string, to: string): Promise<DailyAction[]> {
  if (isDemoMode) return demoDaily.filter((a) => a.action_date >= from && a.action_date <= to);
  const supabase = await createClient();
  const { data } = await supabase
    .from("daily_actions")
    .select("*")
    .gte("action_date", from)
    .lte("action_date", to)
    .order("action_date", { ascending: false })
    .order("created_at", { ascending: true });
  return (data ?? []) as DailyAction[];
}

/** Rencana pribadi yang belum selesai dengan tanggal sesudah `after`, untuk bagian "Akan datang" di Hari ini. */
async function getLaterPlansRaw(after: string): Promise<DailyAction[]> {
  if (isDemoMode) return demoDaily.filter((a) => a.action_date > after && !a.done);
  const supabase = await createClient();
  const { data } = await supabase.from("daily_actions").select("*").eq("done", false).gt("action_date", after).order("action_date").limit(60);
  return ((data ?? []) as DailyAction[]).filter((a) => a.status !== "closed");
}
export const getLaterPlans = cache(getLaterPlansRaw);

async function getProgressStatsRaw() {
  const today = todayJakarta();
  const [range, dreams] = await Promise.all([getDailyRange(todayJakarta(-29), todayJakarta(1)), getDreams()]);
  const daily = range.filter((a) => a.action_date <= today);
  let dreamActionsDone = 0;
  if (isDemoMode) dreamActionsDone = demoActions.filter((a) => a.done).length;
  else {
    const supabase = await createClient();
    const { count } = await supabase.from("dream_actions").select("id", { count: "exact", head: true }).eq("done", true);
    dreamActionsDone = count ?? 0;
  }
  // Hitungan konsisten ramah: 5 dari 7 hari + 2 jatah libur per minggu (lihat lib/consistency.ts).
  const consistency = await getConsistency();
  const streak = consistency.streak;
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const date = todayJakarta(i - 6);
    const items = daily.filter((a) => a.action_date === date);
    return { date, total: items.length, done: items.filter((a) => a.done).length };
  });
  return {
    streak,
    consistency,
    last7,
    dailyDone30: daily.filter((a) => a.done).length,
    dailyTotal30: daily.length,
    dreamActionsDone,
    dreamsAchieved: dreams.filter((d) => d.status === "achieved").length,
    dreamsActive: dreams.filter((d) => d.status === "active").length,
  };
}

export async function getLifePlan(): Promise<LifePlan | null> {
  if (isDemoMode) return demoLifePlan;
  const supabase = await createClient();
  const { data } = await supabase.from("life_plans").select("core_values, vision, priorities, updated_at").maybeSingle();
  return (data as LifePlan | null) ?? null;
}

export type AssessmentResult = { id: string; scores: Record<string, number>; created_at: string };

async function getAssessmentResultsRaw(key: string, limit = 5): Promise<AssessmentResult[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("assessment_results")
    .select("id, scores, created_at")
    .eq("assessment_key", key)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as AssessmentResult[];
}

// Satu kali per permintaan (halaman memanggilnya dari beberapa komponen).
export const getDreams = cache(getDreamsRaw);
export const getProgressStats = cache(getProgressStatsRaw);

/** Mulai tanggal ini laporan ikut terisi dari aktivitas lain. Hari sebelumnya dihitung seperti dulu (SQL 166 dan 168). */
const SMART_FROM = "2026-12-31";

/**
 * Tanggal-tanggal "terisi" 13 minggu terakhir: rencana selesai, kebiasaan, syukur, transaksi, atau tanda tanpa transaksi.
 * Dipakai untuk hitungan konsisten ramah dan sambutan kembali di Hari ini.
 */
async function getConsistencyRaw(): Promise<Consistency> {
  const today = todayJakarta();
  const from = todayJakarta(-90);
  if (isDemoMode) {
    const done = demoDaily.filter((a) => a.done).map((a) => a.action_date);
    const from7 = todayJakarta(-6);
    const d7 = done.filter((x) => x >= from7);
    const act = new Set(d7).size;
    return {
      ...computeConsistency(done, today),
      feed: { rencana: done.includes(today), kebiasaan: false, syukur: false, uang: false },
      snacks: ["belajar"],
      meals: { today: [], waiting: [...(done.includes(today) ? [{ day: today, kind: "rencana" as const }] : []), { day: today, kind: "belajar" as const }] },
      week7: { from: from7, to: today, done: d7.length, habits: 9, syukur: 12, moneyDays: 4, activeDays: Math.max(act, 5), fullDays: 2, points: 230 },
    };
  }
  const supabase = await createClient();
  const { user } = await getMe();
  const uid = user?.id ?? "";
  // Terbaru dulu: server memberi paling banyak 1.000 baris, jadi catatan hari ini tidak boleh ikut terpotong.
  const [d, h, g, t, c, am, qs, di, sn, ch, ml] = await Promise.all([
    supabase.from("daily_actions").select("action_date").eq("done", true).gte("action_date", from).lte("action_date", today).order("action_date", { ascending: false }),
    supabase.from("habit_logs").select("log_date").eq("user_id", uid).gte("log_date", from).lte("log_date", today).order("log_date", { ascending: false }),
    supabase.from("gratitude_entries").select("entry_date").eq("user_id", uid).gte("entry_date", from).lte("entry_date", today),
    supabase.from("fin_transactions").select("tx_date, source").eq("user_id", uid).gte("tx_date", from).lte("tx_date", today).order("tx_date", { ascending: false }),
    supabase.from("fin_checks").select("check_date").gte("check_date", from).lte("check_date", today),
    // Amalan Baik (Game Doa & Afirmasi, SQL 100) ikut menghitung hari terisi. Sebelum SQL: data kosong.
    supabase.from("amalan_logs").select("day").eq("user_id", uid).gte("day", from).lte("day", today),
    // Membaca Al-Qur'an (SQL 145). Sebelum SQL: data kosong.
    supabase.from("quran_sessions").select("day").eq("user_id", uid).gte("day", from).lte("day", today),
    // Diary (SQL 104): hanya tanggal, tetap terbaca walau Diary terkunci. Sebelum SQL: data kosong.
    supabase.rpc("diary_active_days", { p_from: from }),
    // Camilan Teman Tumbuh dari semua aktivitas lain (SQL 147), sudah satu baris per jenis per hari.
    supabase.from("tumbu_feeds").select("day, kind").eq("user_id", uid).gte("day", from).lte("day", today),
    // Tantangan yang diisi (SQL 116) = Kebiasaan, walau tidak tersambung ke daftar kebiasaan.
    supabase.from("challenge_logs").select("log_date").eq("user_id", uid).eq("done", true).gte("log_date", todayJakarta(-6)).lte("log_date", today),
    // Yang sudah disuapkan ke Teman Tumbuh (SQL 166).
    supabase.from("tumbu_meals").select("day, kind").eq("user_id", uid).gte("day", todayJakarta(-MEAL_DAYS)).lte("day", today),
  ]);
  const dates: string[] = [
    ...((d.data ?? []) as { action_date: string }[]).map((r) => r.action_date),
    ...((h.data ?? []) as { log_date: string }[]).map((r) => r.log_date),
    ...((g.data ?? []) as { entry_date: string }[]).map((r) => r.entry_date),
    ...((t.data ?? []) as { tx_date: string }[]).map((r) => r.tx_date),
    ...((c.data ?? []) as { check_date: string }[]).map((r) => r.check_date),
    ...((am.data ?? []) as { day: string }[]).map((r) => r.day),
    ...((qs.data ?? []) as { day: string }[]).map((r) => r.day),
    ...((sn.data ?? []) as { day: string }[]).map((r) => r.day),
    ...((di.error ? [] : (di.data ?? [])) as (string | { diary_active_days: string })[]).map((r) => (typeof r === "string" ? r : r.diary_active_days)).filter((x) => x <= today),
  ];
  // Kartu Pekan Ini: 7 hari terakhir dari data yang sama (tanpa query tambahan).
  const from7 = todayJakarta(-6);
  const in7 = (rows: unknown[] | null, k: string) => ((rows ?? []) as Record<string, string>[]).map((r) => r[k]).filter((x) => x >= from7);
  // 4 laporan terisi dari semua aktivitas (Ridha, 31 Des 2026). Aturannya WAJIB sama dengan daily_reports di SQL 169.
  const feeds = ((sn.data ?? []) as { day: string; kind: string }[]).filter((r) => r.day >= from7);
  const act7 = (...kinds: string[]) => feeds.filter((r) => r.day >= SMART_FROM && kinds.includes(r.kind)).map((r) => r.day);
  const perType = [
    [...in7(d.data, "action_date"), ...act7("kerja", "bisnis")],
    [...in7(h.data, "log_date"), ...act7("ibadah"), ...in7(ch.data, "log_date").filter((x) => x >= SMART_FROM)],
    in7(g.data, "entry_date"),
    [...in7(((t.data ?? []) as { tx_date: string; source: string | null }[]).filter(ownMoney), "tx_date"), ...in7(c.data, "check_date")],
  ].map((x) => new Set(x));
  const feed = { rencana: perType[0].has(today), kebiasaan: perType[1].has(today), syukur: perType[2].has(today), uang: perType[3].has(today) };
  const days7 = new Map<string, number>();
  for (const set of perType) for (const day of set) days7.set(day, (days7.get(day) ?? 0) + 1);
  const fullDays = [...days7.values()].filter((n) => n === 4).length;
  const week7 = {
    from: from7,
    to: today,
    done: in7(d.data, "action_date").length,
    habits: in7(h.data, "log_date").length,
    syukur: in7(g.data, "entry_date").length,
    moneyDays: perType[3].size,
    activeDays: days7.size,
    fullDays,
    points: [...days7.values()].reduce((s2, n) => s2 + n * 4, 0) + fullDays * 8,
  };
  const snacks = sn.error ? undefined : feeds.filter((r) => r.day === today).map((r) => r.kind).filter(isSnack);
  let meals: Meals | undefined;
  if (!ml.error) {
    const ate = new Set(((ml.data ?? []) as { day: string; kind: string }[]).map((r) => `${r.day}|${r.kind}`));
    const keys = FOODS.map((f) => f.key);
    const waiting: Meals["waiting"] = [];
    for (let i = 0; i <= MEAL_DAYS; i++) {
      const day = todayJakarta(-i);
      const ready: MealKey[] = [...keys.filter((_, k) => perType[k].has(day)), ...feeds.filter((r) => r.day === day).map((r) => r.kind).filter(isSnack)];
      waiting.push(...ready.filter((k) => !ate.has(`${day}|${k}`)).map((kind) => ({ day, kind })));
    }
    meals = { today: [...keys, ...SNACKS.map((s) => s.key)].filter((k) => ate.has(`${today}|${k}`)), waiting };
  }
  return { ...computeConsistency(dates, today), feed, snacks, meals, week7 };
}
export const getConsistency = cache(getConsistencyRaw);
export const getDailyRange = cache(getDailyRangeRaw);
export const getAssessmentResults = cache(getAssessmentResultsRaw);
export const getOpenActions = cache(getOpenActionsRaw);
