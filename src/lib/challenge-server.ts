import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getAccount, getLimit, isAdmin } from "./plans";
import { parseAvatar, type AvatarConfig } from "./avatar";
import { todayJakarta } from "./format";
import type { Place } from "./prayer";
import { posOfRegency } from "./regency-pos";
import { TEMPLATES, addDays, withPrayer, type Challenge } from "./challenge";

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

export type ChallengeLimits = { max: number | null; days: number | null; custom: boolean; /** Jam pengingat per tantangan. Lebih dari 1 = juga boleh diingatkan sebelum waktu sholat. */ remind: number };

/** Batas paket (Admin > Paket): jumlah bersamaan, lama maksimal, boleh buat sendiri. Admin = tanpa batas. */
export const getChallengeLimits = cache(async (): Promise<ChallengeLimits> => {
  if (isDemoMode) return { max: 3, days: null, custom: true, remind: 3 };
  const [max, days, custom, remind, acc] = await Promise.all([getLimit("challenge"), getLimit("challenge_days"), getLimit("challenge_custom"), getLimit("challenge_remind"), getAccount()]);
  if (isAdmin(acc.role)) return { max: null, days: null, custom: true, remind: 3 };
  return { max, days, custom: custom !== 0, remind: Math.min(3, Math.max(1, remind ?? 3)) };
});

export type ChallengePast = { id: string; title: string; emoji: string; goal_days: number; done: number; status: "done" | "stopped"; at: string };

/** Riwayat tantangan yang sudah selesai / dihentikan. */
export async function getPastChallenges(): Promise<ChallengePast[]> {
  if (isDemoMode) return [{ id: "demo-9", title: "Minum air putih", emoji: "💧", goal_days: 30, done: 30, status: "done", at: todayJakarta(-40) }];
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

export type ChallengeDetail = { c: Omit<Challenge, "logs">; logs: { log_date: string; done: boolean; value: number | null; slots: string[]; feel: number | null; note: string | null }[] };

/** Halaman satu tantangan: data + 60 laporan terakhir. */
export async function getChallenge(id: string): Promise<ChallengeDetail | null> {
  if (isDemoMode) {
    const day = todayJakarta();
    const c = demoItems(day).find((x) => x.id === id);
    return c ? { c, logs: Array.from({ length: Math.min(19, c.done_count) }, (_, i) => ({ log_date: addDays(day, -1 - i), done: true, value: c.target, slots: c.slots.map((s) => s.k), feel: 3 + (i % 3), note: i === 0 ? "Hari ini terasa lebih ringan." : null })) } : null;
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const [c, l, n] = await Promise.all([
    supabase.from("challenges").select("*, dreams(title)").eq("id", id).maybeSingle(),
    supabase.from("challenge_logs").select("log_date, done, value, slots, feel, note").eq("challenge_id", id).order("log_date", { ascending: false }).limit(60),
    supabase.from("challenge_logs").select("log_date", { count: "exact", head: true }).eq("challenge_id", id).eq("done", true),
  ]);
  if (!c.data) return null;
  const row = c.data as Record<string, unknown> & { dreams?: { title: string } | null };
  const logs = (l.data ?? []) as ChallengeDetail["logs"];
  return {
    c: { ...(row as unknown as Challenge), target: row.target === null ? null : Number(row.target), dream: row.dreams?.title ?? null, done_count: n.count ?? 0, last_done: logs.find((x) => x.done)?.log_date ?? null },
    logs,
  };
}
