import "server-only";
import { cache } from "react";
import { dayOf, getMyAgenda, timeRange } from "./agenda";
import { timeOf } from "./agenda-shared";
import { aiConfigured } from "./ai";
import { MAX_PICKS, MOMENT_PART, START_MIN, buildGuide, choices, nextUp, partAt, placeEvents, validStarts, type DayAi, type DayChoice, type GuideItem, type NextUp, type PartKey } from "./day-guide";
import { getDreamDay } from "./dream-daily-server";
import { getMeals, getFeedPlan } from "./feed-plan-server";
import { todayJakarta } from "./format";
import { getJadwal } from "./jadwal-server";
import { nightNow } from "./rest";
import { getReminders } from "./reminder-server";
import { getAccount, getLimit, isAdmin } from "./plans";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getAccQueue } from "./team";

/** Menit sejak 00.00 WIB. */
export const minutesNow = () => {
  const d = new Date(Date.now() + 7 * 3_600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};
const mins = (iso: string) => {
  const [h, m] = timeOf(iso).split(":").map(Number);
  return h * 60 + m;
};

/** Pilihan hari ini dan jam sendiri (SQL 179). ready = false: panduannya tetap jalan, pilihannya belum bisa disimpan. */
export const getDayPicks = cache(async (): Promise<{ picks: string[]; ready: boolean }> => {
  if (isDemoMode) return { picks: [], ready: true };
  const db = await createClient();
  const { data, error } = await db.from("day_picks").select("items").eq("day", todayJakarta()).maybeSingle();
  return { picks: ((data?.items ?? []) as string[]).slice(0, MAX_PICKS), ready: !error };
});

export const canOwnHours = cache(async (): Promise<boolean> => {
  const [limit, acc] = await Promise.all([getLimit("day_guide"), getAccount()]);
  return isAdmin(acc.role) || limit !== 0;
});

/** Jam tiap bagian hari. Paket turun = kembali ke jam bawaan, pilihannya tetap tersimpan. */
export const getStarts = cache(async (): Promise<number[]> => {
  if (isDemoMode || !(await canOwnHours())) return START_MIN;
  const db = await createClient();
  const { data } = await db.from("day_guide").select("starts").maybeSingle();
  return validStarts(data?.starts) ? data.starts : START_MIN;
});

export type DayGuide = { list: GuideItem[]; next: NextUp[]; part: PartKey; now: number; starts: number[]; picks: string[]; choices: DayChoice[]; ready: boolean; closed: boolean };

/** Panduan hari ini dari daftar yang sudah ada. Semua sumbernya memakai cache yang sama dengan Hari ini dan Taman. */
export const getDayGuide = cache(async (): Promise<DayGuide> => {
  const today = todayJakarta();
  const span = [new Date(`${today}T00:00:00+07:00`).toISOString(), new Date(`${todayJakarta(1)}T00:00:00+07:00`).toISOString()] as const;
  const [plan, meals, { picks: saved, ready }, starts, dream, agenda, acc, jadwal, reminders] = await Promise.all([
    getFeedPlan(),
    getMeals(),
    getDayPicks(),
    getStarts(),
    getDreamDay().catch(() => null),
    getMyAgenda(...span).catch(() => []),
    getAccQueue().catch(() => []),
    getJadwal(...span).catch(() => []),
    getReminders().catch(() => null),
  ]);
  // Yang dipilih lalu dihapus, dibatalkan, atau dipindah ke besok tidak dihitung lagi.
  const known = new Set([...plan.rencana.items, ...plan.rencana.late].map((i) => i.id));
  const picks = saved.filter((id) => known.has(id));
  const now = minutesNow();
  const list = placeEvents(
    buildGuide({
      plan,
      picks,
      events: [
        ...agenda
          .filter((a) => dayOf(a.starts_at) === today && a.my !== "declined")
          .map((a) => ({ id: a.id, title: a.title, note: timeRange(a), href: `/tim/acara/${a.id}`, ...(a.all_day ? {} : { from: mins(a.starts_at), to: a.ends_at ? (dayOf(a.ends_at) === today ? mins(a.ends_at) : 1440) : undefined }) })),
        ...jadwal.map((j) => ({ id: j.id, title: `${j.icon} ${j.title}`, note: `${timeRange({ ...j, all_day: false })} · ${j.note}`, href: j.href, done: j.done, from: mins(j.starts_at), to: dayOf(j.ends_at) === today ? mins(j.ends_at) : 1440 })),
      ],
      reminders: (reminders?.list ?? [])
        .filter((r) => r.status === "active" && !reminders!.locked.has(r.id) && r.due_date <= today && !(r.snooze_until && r.snooze_until > today))
        .map((r) => ({ id: r.id, title: `${r.emoji} ${r.title}`, late: r.due_date < today })),
      dream: dream
        ? {
            title: dream.dream.title,
            stepId: dream.step?.when === "today" || dream.step?.when === "late" ? dream.step.id : null,
            part: dream.focus?.moment ? MOMENT_PART[dream.focus.moment] : null,
            offer: dream.step ? null : (dream.next[0]?.title ?? dream.ideas[0] ?? null),
          }
        : null,
      acc: acc.length,
      close: meals.close,
      late: !!nightNow()?.late,
    }),
    starts,
  );
  return { list, next: nextUp(list, now, starts), part: partAt(now, starts), now, starts, picks, choices: choices(plan, dream?.step?.id), ready, closed: !!meals.close?.closed };
});

export const DAY_AI_KIND = "panduan_hari";
export async function getDayAi(): Promise<{ saved: DayAi | null; access: "on" | "locked" | "off" }> {
  if (isDemoMode || !aiConfigured()) return { saved: null, access: "off" };
  const db = await createClient();
  const [{ data }, limit] = await Promise.all([db.from("ai_notes").select("content").eq("kind", DAY_AI_KIND).eq("period", todayJakarta()).maybeSingle(), getLimit("ai_journal")]);
  return { saved: (data?.content as DayAi | undefined) ?? null, access: limit === 0 ? "locked" : "on" };
}

/** Kapan paling sering bekerja fokus, dari timer kerja 30 hari terakhir. null = catatannya belum cukup. */
export async function getBestHours(starts: number[]): Promise<{ part: PartKey; pct: number; sessions: number } | null> {
  if (isDemoMode) return null;
  const db = await createClient();
  const { data: me } = await db.auth.getClaims();
  const uid = me?.claims.sub;
  if (!uid) return null;
  const from = `${todayJakarta(-30)}T00:00:00+07:00`;
  // Pomodoro untuk tugas sudah ikut di timer kerja, jadi yang ditambahkan hanya yang untuk rencana pribadi atau mimpi.
  const [logs, pomo] = await Promise.all([
    db.from("ws_time_logs").select("started_at, ended_at").eq("user_id", uid).not("ended_at", "is", null).gte("started_at", from).limit(1000),
    db.from("pomodoros").select("started_at, ended_at").eq("user_id", uid).is("task_id", null).gte("started_at", from).limit(1000),
  ]);
  const rows = [...(logs.data ?? []), ...(pomo.data ?? [])] as { started_at: string; ended_at: string }[];
  if (rows.length < 5) return null;
  const sum = new Map<PartKey, number>();
  let all = 0;
  for (const r of rows) {
    // Timer yang lupa dihentikan tidak boleh mengalahkan yang lain.
    const len = Math.min(180, Math.max(0, (Date.parse(r.ended_at) - Date.parse(r.started_at)) / 60_000));
    const p = partAt(mins(r.started_at), starts);
    sum.set(p, (sum.get(p) ?? 0) + len);
    all += len;
  }
  const best = [...sum.entries()].sort((a, b) => b[1] - a[1])[0];
  return best && all > 0 ? { part: best[0], pct: Math.round((best[1] / all) * 100), sessions: rows.length } : null;
}
