import "server-only";
import { cache } from "react";
import { getDailyRange, getDreams } from "./data";
import { closerText, isMoment, mainDream, perDay, smallAmounts, type DreamFocus } from "./dream-daily";
import { glowOf } from "./dream-scene";
import { STEP_IDEAS } from "./dream-templates";
import { getDreamDays, getDreamPhotos } from "./dream-visual-server";
import { getPockets } from "./finance-server";
import { todayJakarta } from "./format";
import { getMe } from "./me";
import { getAccount, getLimit, isAdmin } from "./plans";
import { earmarked, freeBalance, pocketName } from "./pockets";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { isEmergency, type DailyAction, type Dream } from "./types";

/** Pilihan member (SQL 177). ready = false berarti SQL belum dijalankan: mimpi utama tetap tampil, pengaturannya belum. */
export const getDreamFocus = cache(async (): Promise<{ focus: DreamFocus | null; ready: boolean }> => {
  if (isDemoMode) return { focus: null, ready: true };
  const db = await createClient();
  const { data, error } = await db.from("dream_focus").select("dream_id, moment, amount, remind").maybeSingle();
  if (error) return { focus: null, ready: false };
  return { focus: data ? { dream_id: data.dream_id as string, moment: isMoment(data.moment) ? data.moment : null, amount: data.amount == null ? null : Number(data.amount), remind: !!data.remind } : null, ready: true };
});

/** Pengingat dan jejak 30 hari: Plus dan Pro AI (Admin > Paket, fitur dream_daily). */
export async function canDreamDaily(): Promise<boolean> {
  const [limit, acc] = await Promise.all([getLimit("dream_daily"), getAccount()]);
  return isAdmin(acc.role) || limit !== 0;
}

export const getMainDream = cache(async (): Promise<Dream | null> => {
  const [dreams, { focus }] = await Promise.all([getDreams(), getDreamFocus()]);
  return mainDream(dreams, focus?.dream_id);
});

/** Mimpi aktif untuk pilihan di lembar Catat: mimpi utama paling atas, lengkap dengan sisa dananya. */
export async function dreamOptions() {
  const [dreams, main] = await Promise.all([getDreams(), getMainDream()]);
  return dreams
    .filter((d) => d.status === "active")
    .sort((a, b) => Number(b.id === main?.id) - Number(a.id === main?.id))
    .map((d) => ({ id: d.id, title: d.title, left: d.target_amount ? Math.max(0, d.target_amount - d.saved_amount) : 0 }));
}

const isOpen = (a: DailyAction) => (a.status ? a.status === "open" : !a.done);

export type DreamDay = {
  dream: { id: string; title: string; category: string; scene: string | null; why: string | null; emergency: boolean; target: number | null; saved: number };
  /** Mimpi utama: selalu paling depan. */
  main: boolean;
  /** Semua langkahnya, urut dari yang ditulis lebih dulu. */
  steps: { id: string; title: string; done: boolean }[];
  /** Versi foto sendiri. null = animasi. */
  photo: number | null;
  /** Seberapa jelas gambarnya, 0 sampai 100 (lib/dream-scene.ts). */
  glow: number;
  /** Berapa hari mimpi ini sudah digerakkan. */
  days: number;
  /** Langkah yang sedang dijadwalkan. when: hari ini, tertinggal dari hari lalu, atau sudah dipindah ke besok. */
  step: { id: string; title: string; done: boolean; when: "today" | "late" | "tomorrow" } | null;
  /** Langkah yang bisa dipilih untuk hari ini, urut dari yang ditulis lebih dulu. */
  next: { id: string; title: string }[];
  ideas: string[];
  focus: DreamFocus | null;
  ready: boolean;
  savedToday: number;
  stepsToday: number;
  /** Uang per hari menurut target. */
  need: number | null;
  amounts: number[];
  /** Kantong sendiri yang masih punya uang bebas, terbanyak di atas. */
  pocket: { id: string; name: string; free: number } | null;
  closer: string;
};

/** Semua mimpi aktif hari ini, mimpi utama paling depan. Dipakai kartu kecil di Hari ini dan kartu besar di Taman, jadi isinya selalu sama. */
export const getDreamDayList = cache(async (): Promise<DreamDay[]> => {
  const [all, main] = await Promise.all([getDreams(), getMainDream()]);
  if (!main) return [];
  const list = [main, ...all.filter((d) => d.status === "active" && d.id !== main.id).sort((a, b) => Number(isEmergency(a)) - Number(isEmergency(b)) || (a.target_date ?? "9999").localeCompare(b.target_date ?? "9999") || a.created_at.localeCompare(b.created_at))];
  const today = todayJakarta();
  const tomorrow = todayJakarta(1);
  const ids = list.map((d) => d.id);
  const [{ focus, ready }, daily, pockets, rows, photos, days] = await Promise.all([getDreamFocus(), getDailyRange(todayJakarta(-29), tomorrow), getPockets(), readDreams(ids, today), getDreamPhotos(), Promise.all(ids.map((id) => getDreamDays(id).catch(() => 0)))]);
  const pocket = pockets
    .filter((p) => p.own !== false && !p.tracked_only && p.wallet === "personal" && !p.book_id && freeBalance(p) >= 1000)
    .sort((a, b) => Number(earmarked(b) > 0) - Number(earmarked(a) > 0) || freeBalance(b) - freeBalance(a))[0];
  return list.map((d, n) => {
    const steps = rows.steps.filter((s) => s.dream_id === d.id).map((s) => ({ id: s.id, title: s.title, done: s.done }));
    const saved = rows.saved.get(d.id) ?? 0;
    const mine = daily.filter((a) => a.dream_id === d.id && a.status !== "closed");
    const fromStep = mine.filter((a) => a.dream_action_id);
    const now = fromStep.find((a) => a.action_date === today && isOpen(a)) ?? fromStep.find((a) => a.action_date === today);
    const late = fromStep.find((a) => a.action_date < today && isOpen(a));
    const moved = fromStep.find((a) => a.action_date === tomorrow && isOpen(a));
    const picked = now ?? late ?? moved;
    const step = picked ? { id: picked.id, title: picked.title, done: !isOpen(picked), when: picked === now ? ("today" as const) : picked === late ? ("late" as const) : ("tomorrow" as const) } : null;
    const stepsToday = mine.filter((a) => a.action_date === today && !isOpen(a)).length;
    const left = d.target_amount ? Math.max(0, d.target_amount - d.saved_amount) : 0;
    const need = perDay(d, today);
    const titles = new Set(steps.map((s) => s.title));
    return {
      dream: { id: d.id, title: d.title, category: d.category, scene: d.scene ?? null, why: d.why, emergency: isEmergency(d), target: d.target_amount, saved: d.saved_amount },
      main: n === 0,
      photo: photos.get(d.id) ?? null,
      glow: glowOf(d.target_amount ? (d.saved_amount / d.target_amount) * 100 : null, steps.length ? (steps.filter((s) => s.done).length / steps.length) * 100 : null, days[n]),
      days: days[n],
      step,
      steps,
      next: steps.filter((s) => !s.done).slice(0, 6).map((s) => ({ id: s.id, title: s.title })),
      ideas: (STEP_IDEAS[d.category] ?? STEP_IDEAS.Lainnya).filter((x) => !titles.has(x)),
      focus: n === 0 ? focus : null,
      ready,
      savedToday: saved,
      stepsToday,
      need,
      amounts: left > 0 ? smallAmounts(need, focus?.dream_id === d.id ? focus.amount : null, left) : [],
      pocket: pocket ? { id: pocket.id, name: pocketName(pocket), free: freeBalance(pocket) } : null,
      closer: closerText(stepsToday, saved),
    };
  });
});

/** Keadaan mimpi utama hari ini. null = belum punya mimpi yang aktif. */
export const getDreamDay = cache(async (): Promise<DreamDay | null> => (await getDreamDayList())[0] ?? null);

async function readDreams(ids: string[], today: string): Promise<{ steps: { id: string; dream_id: string; title: string; done: boolean }[]; saved: Map<string, number> }> {
  if (isDemoMode) {
    const { demoActions } = await import("./demo");
    return { steps: demoActions.filter((a) => ids.includes(a.dream_id)), saved: new Map() };
  }
  const [db, me] = await Promise.all([createClient(), getMe()]);
  const [a, f] = await Promise.all([
    db.from("dream_actions").select("id, dream_id, title, done").in("dream_id", ids).order("created_at").limit(1000),
    db.from("fin_dream_funds").select("dream_id, amount").eq("user_id", me.user?.id ?? "").in("dream_id", ids).eq("kind", "save").gte("created_at", `${today}T00:00:00+07:00`),
  ]);
  const saved = new Map<string, number>();
  for (const r of (f.data ?? []) as { dream_id: string; amount: number }[]) saved.set(r.dream_id, (saved.get(r.dream_id) ?? 0) + Number(r.amount));
  return { steps: (a.data ?? []) as { id: string; dream_id: string; title: string; done: boolean }[], saved };
}

export type TrailDay = { day: string; step: boolean; saved: boolean };
/** Jejak: hari mana saja ada langkah atau tabungan untuk mimpi ini. Paling lama di kiri. */
export async function getDreamTrail(dreamId: string, days: number): Promise<TrailDay[]> {
  const list = Array.from({ length: days }, (_, i) => todayJakarta(i - days + 1));
  if (isDemoMode) return list.map((day, i) => ({ day, step: i % 3 !== 1, saved: i % 4 === 0 }));
  const [db, me, daily] = await Promise.all([createClient(), getMe(), getDailyRange(todayJakarta(-29), todayJakarta(1))]);
  const { data } = await db.from("fin_dream_funds").select("created_at").eq("user_id", me.user?.id ?? "").eq("dream_id", dreamId).eq("kind", "save").gte("created_at", `${list[0]}T00:00:00+07:00`).limit(1000);
  const saved = new Set((data ?? []).map((r) => new Date(r.created_at as string).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })));
  const steps = new Set(daily.filter((a) => a.dream_id === dreamId && a.status !== "closed" && !isOpen(a)).map((a) => a.action_date));
  return list.map((day) => ({ day, step: steps.has(day), saved: saved.has(day) }));
}
