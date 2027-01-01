import "server-only";
import { dayOf, getMyAgenda, timeRange } from "./agenda";
import { getAmalanku } from "./amalanku-server";
import { emojiOf, isSantai, titleFor } from "./amalanku";
import { statusOf, getHabitsToday } from "./assistant";
import { scheduled, steadyHabits } from "./challenge";
import { getChallenges } from "./challenge-server";
import { getDailyRange } from "./data";
import { getDayCloses } from "./day-close-server";
import { deedOf, nextDay } from "./deeds";
import { getDreamDay } from "./dream-daily-server";
import { getIkhtiar } from "./ikhtiar-server";
import { todayJakarta } from "./format";
import { getJadwal } from "./jadwal-server";
import { plainTitle } from "./proof";
import { getReminders } from "./reminder-server";
import { nightNow, type RestInfo, type RestRow } from "./rest";
import { getMyTeamItems, getMyTeamTasks } from "./team";

/** Kebiasaan yang dijadwalkan pada satu hari. Aturannya sama dengan makanan Kebiasaan (feed-plan-server.ts). */
async function habitsOn(day: string): Promise<RestRow[]> {
  const [{ habits }, ch, am, ik] = await Promise.all([getHabitsToday(), getChallenges(), getAmalanku().catch(() => null), getIkhtiar().catch(() => null)]);
  const out: RestRow[] = steadyHabits(habits, ch.items).map((h) => ({ id: h.id, title: `${h.emoji} ${h.name}` }));
  for (const c of ch.items) if (c.status === "active" && c.start_date <= day && scheduled(c, day)) out.push({ id: c.id, title: `${c.emoji} ${c.title}` });
  for (const r of am?.ready ? am.rows : []) {
    if ((r.dari && r.dari.t !== "quran") || isSantai(r.set_key)) continue;
    const deed = r.set_key.startsWith("a:") ? deedOf(r.set_key) : undefined;
    if (deed && nextDay(deed, day) !== day) continue;
    out.push({ id: r.id, title: `${emojiOf(r.set_key)} ${titleFor(r.set_key, ik?.own ?? [])}` });
  }
  return out;
}

/** Acara berjam lebih dulu, lalu tugas dan pengingat. */
async function agendaOn(day: string): Promise<RestRow[]> {
  const today = todayJakarta();
  const start = new Date(`${day}T00:00:00+07:00`);
  const span = [start.toISOString(), new Date(start.getTime() + 86_400_000).toISOString()] as const;
  const [agenda, jadwal, plans, tasks, points, reminders] = await Promise.all([
    getMyAgenda(...span).catch(() => []),
    getJadwal(...span).catch(() => []),
    getDailyRange(todayJakarta(-29), todayJakarta(1)),
    getMyTeamTasks(today, todayJakarta(1)),
    getMyTeamItems(today, day),
    getReminders().catch(() => null),
  ]);
  const now = Date.now();
  const timed = [
    ...agenda.filter((a) => dayOf(a.starts_at) === day && a.my !== "declined" && (a.all_day || Date.parse(a.starts_at) > now)).map((a) => ({ at: a.all_day ? 0 : Date.parse(a.starts_at), id: a.id, title: a.title, time: timeRange(a), note: undefined as string | undefined })),
    ...jadwal.filter((j) => !j.done && Date.parse(j.starts_at) > now).map((j) => ({ at: Date.parse(j.starts_at), id: j.id, title: `${j.icon} ${j.title}`, time: timeRange({ ...j, all_day: false }), note: j.note })),
  ].sort((a, b) => a.at - b.at);
  const mine = tasks.filter((t) => t.status === "open" && (t.plan_date === day || t.due_date === day));
  // Poin dari tugas yang sudah ada di daftar tidak ditulis dua kali.
  const shown = new Set(mine.map((t) => t.id));
  return [
    ...timed.map((t): RestRow => ({ id: t.id, title: t.title, time: t.time, note: t.note })),
    ...plans.filter((a) => a.action_date === day && statusOf(a) === "open").map((a) => ({ id: a.id, title: a.title })),
    ...mine.map((t) => ({ id: t.id, title: t.title, note: t.ws_name })),
    ...points.filter((i) => !i.done && i.plan_date === day && !shown.has(i.task_id)).map((i) => ({ id: i.id, title: plainTitle(i.title), note: i.task_title })),
    ...(reminders?.list ?? []).filter((r) => r.status === "active" && !reminders!.locked.has(r.id) && r.due_date === day).map((r) => ({ id: r.id, title: `${r.emoji} ${r.title}`, note: "Pengingat" })),
  ];
}

/** Isi layar istirahat. null = belum malam, jadi tidak ada yang dibaca. */
export async function getRest(): Promise<RestInfo | null> {
  const n = nightNow();
  if (!n) return null;
  const day = n.late ? todayJakarta() : todayJakarta(1);
  const [closes, habits, agenda, dream] = await Promise.all([getDayCloses().catch(() => null), habitsOn(day).catch(() => []), agendaOn(day).catch(() => []), n.late ? null : getDreamDay().catch(() => null)]);
  return {
    ...n,
    closed: !!closes?.some((c) => c.day === n.night),
    can: !!closes && !n.late,
    day,
    habits,
    agenda,
    closer: dream?.closer ? `Hari ini lebih dekat ke ${dream.dream.title}: ${dream.closer}` : undefined,
  };
}
