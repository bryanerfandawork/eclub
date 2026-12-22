"use server";

import { revalidatePath } from "next/cache";
import { aiConfigured, aiQuota } from "@/lib/ai";
import { getHabitsToday } from "@/lib/assistant";
import { getChallenges } from "@/lib/challenge-server";
import { steadyHabits } from "@/lib/challenge";
import { getDailyRange } from "@/lib/data";
import { todayJakarta } from "@/lib/format";
import { getLimit } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { HabitLite } from "@/lib/status-suggest";
import { saveStatus, type StatusSave } from "./status";

/**
 * Cerita ke Tumbu (Taman, Ridha 14 Des 2026).
 * Gratis: avatar membalas dengan empati, cerita baik disimpan sebagai syukur.
 * Plus (feature story_smart, SQL 093): cerita otomatis mengisi laporan (kebiasaan, rencana baru, rencana yang sudah dikerjakan, uang) dengan pratinjau.
 * Pro AI: /api/ai/cerita, 1 kredit per cerita.
 */
async function smartOk() {
  const lim = await getLimit("story_smart");
  // Sebelum SQL 093 dijalankan: ikut Plus pada fitur game (avatar_game).
  if (lim === null) return (await getLimit("avatar_game")) !== 0;
  return lim !== 0;
}

export type StoryContext = { habits: HabitLite[]; plans: { id: string; title: string }[]; smart: boolean; ai: boolean };

/** Data kecil untuk kotak cerita; dimuat hanya saat kotak dibuka (tidak menambah waktu muat Taman). */
export async function storyContext(): Promise<StoryContext> {
  const today = todayJakarta();
  const supabase = isDemoMode ? null : await createClient();
  const [h, items, smart, q, ch] = await Promise.all([
    getHabitsToday().catch(() => ({ habits: [], logs: [] })),
    getDailyRange(todayJakarta(-7), today).catch(() => []),
    smartOk().catch(() => false),
    supabase && aiConfigured() ? aiQuota(supabase, "ai_messages").catch(() => null) : Promise.resolve(null),
    getChallenges().then((x) => x.items).catch(() => []),
  ]);
  const done = new Set(h.logs.filter((l) => l.log_date === today).map((l) => l.habit_id));
  return {
    habits: steadyHabits(h.habits, ch).map((x) => ({ id: x.id, name: x.name, emoji: x.emoji, done: done.has(x.id) })),
    plans: items.filter((a) => !a.done && (a.status ?? "open") === "open").map((a) => ({ id: a.id, title: a.title })).slice(0, 30),
    smart,
    ai: !!q && q.limit !== 0,
  };
}

/** Simpan cerita. Tanpa Plus hanya syukur yang disimpan (dicek lagi di server). */
export async function saveStory(input: StatusSave & { done?: string[] }): Promise<{ ok: boolean; saved: number; error?: string }> {
  if (isDemoMode) return { ok: false, saved: 0, error: "Mode demo: data belum bisa disimpan." };
  const smart = await smartOk().catch(() => false);
  const r = await saveStatus(smart ? input : { syukur: input.syukur, habits: [], plans: [] });
  let saved = r.saved;
  const ids = smart ? (input.done ?? []).filter((id) => /^[0-9a-f-]{36}$/.test(id)).slice(0, 5) : [];
  if (ids.length) {
    const supabase = await createClient();
    const { error, count } = await supabase.from("daily_actions").update({ done: true, status: "done", closed_at: null }, { count: "exact" }).in("id", ids);
    if (!error) saved += count ?? ids.length;
    for (const p of ["/today", "/dashboard"]) revalidatePath(p);
  }
  return { ...r, ok: r.ok || saved > 0, saved };
}
