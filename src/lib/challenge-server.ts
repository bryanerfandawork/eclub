import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getAccount, getLimit, isAdmin } from "./plans";
import { parseAvatar, type AvatarConfig } from "./avatar";
import { todayJakarta } from "./format";
import type { Place } from "./prayer";
import { posOfRegency } from "./regency-pos";
import { aiConfigured } from "./ai";
import { type Review, type ReviewAi, type ReviewLog } from "./challenge-review";
import { TEMPLATES, addDays, countedHabits, scheduled, withPrayer, type Challenge } from "./challenge";

export type ChallengeState = {
  /** false = SQL 116 belum dijalankan. */
  ready: boolean;
  /** Berjalan, dijeda, dan yang baru selesai (belum dirayakan). */
  items: Challenge[];
  /** Hari terisi terbanyak dalam satu tantangan (untuk Lencana). */
  best: number;
  avatar: AvatarConfig;
  day: string;
  /** Lokasi untuk waktu sholat & jam pengingat: pilihan sendiri, atau kota di profil. */
  place: Place | null;
  /** false = SQL 117 belum dijalankan. */
  remindReady: boolean;
  /** Ada HP yang menerima notifikasi. */
  push: boolean;
};

const DEMO_PLACE = posOfRegency("34.71");

function demoItems(day: string): Challenge[] {
  const make = (key: string, id: string, over: Partial<Challenge>): Challenge => {
    const t = TEMPLATES.find((x) => x.key === key)!;
    return {
      id, tpl: key, title: t.title, emoji: t.emoji, category: t.cat, kind: t.kind, unit: t.unit ?? null, target: t.target ?? null, slots: t.slots ?? [], weekdays: t.weekdays ?? null, at_hour: t.at ?? null,
      goal_days: 40, start_date: addDays(day, -20), resumed_on: addDays(day, -20), dream_id: null, dream: null, habit_id: null, promise: null, feel_before: 3, status: "active", finished_at: null, celebrated_at: null,
      done_count: 0, last_done: null, remind: { on: true }, logs: {}, ...over,
    };
  };
  return [
    make("sholat5", "demo-1", { done_count: 19, last_done: addDays(day, -1), dream: "Umroh bersama Ibu", promise: "Aku melakukan ini supaya hatiku lebih tenang.", logs: { [day]: { done: false, value: null, slots: ["subuh"], feel: null, note: null } } }),
    make("jalan", "demo-2", { goal_days: 180, done_count: 34, last_done: addDays(day, -1) }),
  ];
}

/** Satu panggilan ringan untuk kerangka aplikasi, Hari ini, Taman, dan /tantangan. */
export const getChallenges = cache(async (): Promise<ChallengeState> => {
  const day = todayJakarta();
  if (isDemoMode) return { ready: true, items: demoItems(day).map((c) => withPrayer(c, day, DEMO_PLACE)), best: 34, avatar: parseAvatar({}, null), day, place: DEMO_PLACE, remindReady: true, push: true };
  const none: ChallengeState = { ready: false, items: [], best: 0, avatar: parseAvatar({}, null), day, place: null, remindReady: false, push: false };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("challenge_state");
  if (error || !data) return none;
  const d = data as { items: Challenge[]; best: number; avatar: unknown; gender: string | null; place?: Place | null; regency?: string | null; push?: boolean };
  const place = d.place ? { ...d.place, lat: Number(d.place.lat), lng: Number(d.place.lng) } : posOfRegency(d.regency);
  const items = (d.items ?? []).map((c) => withPrayer({ ...c, target: c.target === null ? null : Number(c.target), done_count: Number(c.done_count) }, day, place));
  return { ready: true, items, place, remindReady: "place" in d, push: d.push === true, best: Number(d.best ?? 0), avatar: parseAvatar(d.avatar, d.gender === "L" || d.gender === "P" ? d.gender : null), day };
});

/** Jumlah Kebiasaan yang dihitung di batas paket. Dipakai saat menambah kebiasaan dan saat tantangan selesai dijadikan kebiasaan. */
export async function countHabits(db: Awaited<ReturnType<typeof createClient>>): Promise<number> {
  const [h, c] = await Promise.all([
    db.from("habits").select("*").eq("archived", false),
    db.from("challenges").select("habit_id, status").or("status.in.(active,paused),and(status.eq.done,celebrated_at.is.null)"),
  ]);
  return countedHabits((h.data ?? []) as { id: string; from_challenge?: boolean }[], (c.data ?? []) as { habit_id: string | null; status: string }[]).length;
}

export type ChallengeLimits = { max: number | null; days: number | null; custom: boolean; /** Jam pengingat per tantangan. Lebih dari 1 = juga boleh diingatkan sebelum waktu sholat. */ remind: number };

/** Batas paket (Admin > Paket): jumlah bersamaan, lama maksimal, boleh buat sendiri. Admin = tanpa batas. */
export const getChallengeLimits = cache(async (): Promise<ChallengeLimits> => {
  if (isDemoMode) return { max: 3, days: null, custom: true, remind: 3 };
  const [max, days, custom, remind, acc] = await Promise.all([getLimit("challenge"), getLimit("challenge_days"), getLimit("challenge_custom"), getLimit("challenge_remind"), getAccount()]);
  if (isAdmin(acc.role)) return { max: null, days: null, custom: true, remind: 3 };
  return { max, days, custom: custom !== 0, remind: Math.min(3, Math.max(1, remind ?? 3)) };
});

export type ChallengeWeek = { id: string; emoji: string; title: string; dream: string | null; /** Hari terisi dari hari berjadwal, 7 hari terakhir. */ done: number; days: number; total: number; goal: number };

/** Tantangan yang berjalan dalam 7 hari terakhir, untuk Rapor Mingguan. */
export async function getChallengeWeek(): Promise<ChallengeWeek[]> {
  const st = await getChallenges();
  const live = st.items.filter((c) => c.status !== "paused");
  if (!live.length) return [];
  const from = addDays(st.day, -6);
  let logs: { challenge_id: string; log_date: string }[] = [];
  if (!isDemoMode) {
    const supabase = await createClient();
    const { data } = await supabase.from("challenge_logs").select("challenge_id, log_date").eq("done", true).gte("log_date", from).in("challenge_id", live.map((c) => c.id));
    logs = data ?? [];
  }
  return live.map((c) => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter((d) => d >= c.start_date && scheduled(c, d)).length;
    const done = isDemoMode ? Math.min(6, c.done_count) : logs.filter((l) => l.challenge_id === c.id).length;
    return { id: c.id, emoji: c.emoji, title: c.title, dream: c.dream, done, days: Math.max(days, done), total: c.done_count, goal: c.goal_days };
  });
}

export type ChallengePast = { id: string; title: string; emoji: string; goal_days: number; done: number; status: "done" | "stopped"; at: string };

/** Riwayat tantangan yang sudah selesai / dihentikan. */
export async function getPastChallenges(): Promise<ChallengePast[]> {
  if (isDemoMode) return [{ id: "demo-9", title: "Minum air putih", emoji: "💧", goal_days: 40, done: 40, status: "done", at: todayJakarta(-10) }];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("challenges")
    .select("id, title, emoji, goal_days, status, finished_at, celebrated_at, created_at, challenge_logs(count)")
    .eq("challenge_logs.done", true)
    .in("status", ["done", "stopped"])
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) return [];
  type Row = { id: string; title: string; emoji: string; goal_days: number; status: "done" | "stopped"; finished_at: string | null; celebrated_at: string | null; created_at: string; challenge_logs: { count: number }[] };
  return ((data ?? []) as unknown as Row[])
    .filter((r) => r.status === "stopped" || r.celebrated_at)
    .map((r) => ({ id: r.id, title: r.title, emoji: r.emoji, goal_days: r.goal_days, done: Number(r.challenge_logs?.[0]?.count ?? 0), status: r.status, at: r.finished_at ?? r.created_at }));
}

export type ChallengeDetail = { c: Omit<Challenge, "logs">; review: Review; /** Semua laporan, terbaru dulu. */ logs: ReviewLog[] };

/** Contoh tantangan selesai untuk mode demo: minum air putih 40 hari, hari Minggu sering terlewat. */
function demoPast(day: string): ChallengeDetail {
  const base = demoItems(day).find((x) => x.id === "demo-2")!;
  const start = addDays(day, -52);
  const logs: ReviewLog[] = [];
  for (let i = 0; logs.length < 40; i++) {
    const d = addDays(start, i);
    if (new Date(`${d}T00:00:00Z`).getUTCDay() === 0 && i % 2) continue;
    logs.push({ log_date: d, done: true, value: 8 + (i % 3), slots: [], feel: Math.min(5, 2 + Math.floor(i / 14) + (i % 2)), note: i % 9 === 4 ? "Badan terasa lebih segar, tidak gampang pusing." : null });
  }
  logs.reverse();
  return {
    c: { ...base, id: "demo-9", tpl: "air", title: "Minum air putih", emoji: "💧", unit: "gelas", target: 8, goal_days: 40, start_date: start, resumed_on: start, status: "done", finished_at: `${logs[0].log_date}T05:00:00Z`, celebrated_at: `${logs[0].log_date}T05:01:00Z`, done_count: 40, last_done: logs[0].log_date, promise: "Supaya tetap sehat menemani anak-anak." },
    review: { feel_after: 5, impact: "Tidur lebih nyenyak dan tidak gampang capek.", plan: "Lanjut 66 hari dan bawa botol minum saat pergi hari Minggu." },
    logs,
  };
}

/** Halaman satu tantangan: data + semua laporannya. */
export async function getChallenge(id: string): Promise<ChallengeDetail | null> {
  if (isDemoMode) {
    const day = todayJakarta();
    if (id === "demo-9") return demoPast(day);
    const c = demoItems(day).find((x) => x.id === id);
    return c ? { c, review: {}, logs: Array.from({ length: Math.min(19, c.done_count) }, (_, i) => ({ log_date: addDays(day, -1 - i), done: true, value: c.target, slots: c.slots.map((s) => s.k), feel: 3 + (i % 3), note: i === 0 ? "Hari ini terasa lebih ringan." : null })) } : null;
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  // Satu permintaan paling banyak 1.000 baris; tantangan terpanjang sekitar 5 tahun.
  const page = (from: number) => supabase.from("challenge_logs").select("log_date, done, value, slots, feel, note").eq("challenge_id", id).order("log_date", { ascending: false }).range(from, from + 999);
  const [c, l] = await Promise.all([supabase.from("challenges").select("*, dreams(title)").eq("id", id).maybeSingle(), page(0)]);
  if (!c.data) return null;
  const row = c.data as Record<string, unknown> & { dreams?: { title: string } | null; review?: Review | null };
  const logs = (l.data ?? []) as ReviewLog[];
  for (let n = logs.length; n >= 1000 && n % 1000 === 0 && n < 5000; ) {
    const more = ((await page(n)).data ?? []) as ReviewLog[];
    if (!more.length) break;
    logs.push(...more);
    n = logs.length;
  }
  return {
    c: { ...(row as unknown as Challenge), target: row.target === null ? null : Number(row.target), dream: row.dreams?.title ?? null, done_count: logs.filter((x) => x.done).length, last_done: logs.find((x) => x.done)?.log_date ?? null },
    review: row.review ?? {},
    logs,
  };
}

export const REVIEW_AI_KIND = "ulasan_tantangan";

/** Ulasan AI yang tersimpan untuk satu tantangan. */
export async function getReviewAi(id: string): Promise<ReviewAi | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("ai_notes").select("content").eq("kind", REVIEW_AI_KIND).eq("period", id).maybeSingle();
  return (data?.content as ReviewAi | undefined) ?? null;
}

/** Hak paket di halaman evaluasi: PDF = Plus ke atas (sama dengan laporan lain), ulasan AI = Pro AI (kuota Coach). */
export async function getReviewAccess(): Promise<{ pdf: boolean; ai: "on" | "locked" | "off" }> {
  if (isDemoMode) return { pdf: true, ai: "off" };
  const [acc, coach] = await Promise.all([getAccount(), getLimit("ai_coach")]);
  return { pdf: acc.plan === "plus" || isAdmin(acc.role), ai: !aiConfigured() ? "off" : coach === 0 ? "locked" : "on" };
}
