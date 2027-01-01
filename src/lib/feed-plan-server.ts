import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { FOODS, hourJakarta, sourceText, type Feed, type FoodKey, type FoodSource } from "./avatar";
import { getAmalanku, getAmalanItems } from "./amalanku-server";
import { emojiOf, isRowDone, isSantai, partsOf, rowsToday, titleFor } from "./amalanku";
import { getDayCloses } from "./day-close-server";
import { getHabitsToday, statusOf } from "./assistant";
import { getChallenges } from "./challenge-server";
import { fmtVal, scheduled, steadyHabits } from "./challenge";
import { plainTitle, proofKindOf } from "./proof";
import { getConsistency, getDailyRange } from "./data";
import { deedOf, nextDay } from "./deeds";
import { CLOSE_HOUR, PLAN_FROM, SYUKUR_N, closedPlan, planOf, type FeedPlan, type PlanItem, type PlannedMeals } from "./feed-plan";
import { todayJakarta } from "./format";
import { getFoodSources } from "./game-server";
import { getIkhtiar } from "./ikhtiar-server";
import { getDueSoon } from "./networth-server";
import { taskWhen, whenText } from "./task-when";
import { getMyTeamItems, getMyTeamTasks, jktDay } from "./team";

const NO_FEED: Feed = { rencana: false, kebiasaan: false, syukur: false, uang: false };

/** Tugas: rencana pribadi, tugas aktivitas, dan poin checklist yang dijadwalkan atau jatuh tempo hari ini, plus yang selesai hari ini. */
async function tugas(today: string, sources: FoodSource[]): Promise<{ items: PlanItem[]; late: PlanItem[] }> {
  const tomorrow = todayJakarta(1);
  const [plans, tasks, points] = await Promise.all([getDailyRange(todayJakarta(-29), tomorrow), getMyTeamTasks(today, tomorrow), getMyTeamItems(today, today)]);
  const items: PlanItem[] = [];
  const late: PlanItem[] = [];
  for (const a of plans) {
    const st = statusOf(a);
    if (st === "closed" || a.action_date > today) continue;
    const row: PlanItem = { id: a.id, title: a.title, done: st === "done", href: `/today#rencana-${a.id}`, tick: { t: "rencana" }, move: "rencana" };
    if (a.action_date === today) items.push(row);
    else if (st === "open") late.push(row);
  }
  for (const t of tasks) {
    const when = taskWhen(t, today);
    // Deadline aslinya ditulis, supaya yang dijadwalkan hari ini tidak dikira harus selesai hari ini (Ridha, 2 Jan 2027).
    const row = { id: t.id, title: t.title, href: `/tim/${t.workspace_id}/tugas/${t.id}`, note: t.status === "open" && t.due_date && t.due_date !== today ? `${t.ws_name} · ${whenText(t.due_date, today)}` : t.ws_name };
    const due = t.plan_date === today || t.due_date === today;
    // Tugas tim selesai lewat isian laporan (bukti, uang, ACC), jadi ketukan membuka isian itu. Aktivitas sendiri cukup satu ketukan.
    const tick: PlanItem["tick"] = t.ws_solo ? { t: "tugas" } : { t: "tugas", opens: true, hint: "Ketuk untuk mengisi laporan selesai" };
    // Tugas tim yang sudah selesai tidak dibuka lagi dari sini supaya ACC-nya tidak batal karena salah ketuk.
    if (t.status === "done") items.push({ ...row, done: true, ...(t.ws_solo ? { tick } : {}) });
    // Menunggu ACC = bagian saya sudah selesai. Yang dikirim di hari lain tidak dihitung sebagai kerja hari ini.
    else if (t.status === "review") {
      if (due || jktDay(t.review_at ?? null) === today) items.push({ ...row, done: true, note: `${t.ws_name} · menunggu ACC` });
    } else if (when === "today") items.push({ ...row, done: false, tick, ...(t.repeat_id ? {} : { move: "tugas" as const }) });
    else if (when === "late") late.push({ ...row, done: false, tick });
  }
  // Poin dari tugas yang sudah ada di daftar hari ini tidak dihitung dua kali. Tugasnya masih nanti tetapi poinnya hari ini: poinnya yang dihitung.
  const mine = new Set([...items, ...late].map((i) => i.id));
  for (const i of points) {
    if (mine.has(i.task_id)) continue;
    const row: PlanItem = { id: i.id, title: plainTitle(i.title), done: i.done, href: `/tim/${i.workspace_id}/tugas/${i.task_id}#poin-${i.id}`, note: i.task_title, geo: i.done || i.task_started ? undefined : i.workspace_id, tick: { t: "poin", ...(!i.done && proofKindOf(i) ? { opens: true, hint: "Ketuk untuk mengisi bukti" } : {}) } };
    if (i.done || i.plan_date === today) items.push(row);
    else if (i.plan_date && i.plan_date < today) late.push(row);
  }
  // Kerja nyata yang tidak ada di daftar (ACC, jualan, stok, rapat) tetap terlihat sebagai selesai.
  const team = items.some((i) => i.done && i.href.startsWith("/tim/"));
  for (const s of sources)
    if (s.kind === "rencana" && s.src !== "rencana" && !(team && ["kerja", "kerja_tugas", "kerja_poin"].includes(s.src))) items.push({ id: `src-${s.src}`, title: sourceText(s), done: true, href: s.src.startsWith("bisnis") ? "/bisnis" : "/tim" });
  return { items, late };
}

/** Kebiasaan: kebiasaan tetap, tantangan yang dijadwalkan, dan Amalanku. Yang sama isinya hanya muncul sekali. */
async function kebiasaan(today: string, sources: FoodSource[]): Promise<PlanItem[]> {
  const [{ habits, logs }, ch, am, ik] = await Promise.all([getHabitsToday(), getChallenges(), getAmalanku().catch(() => null), getIkhtiar().catch(() => null)]);
  const on = new Set(logs.filter((l) => l.log_date === today).map((l) => l.habit_id));
  const items: PlanItem[] = ch.items
    .filter((c) => (c.status === "active" && scheduled(c, today) && c.start_date <= today) || (c.status === "done" && c.logs[today]?.done))
    .map((c) => {
      const log = c.logs[today];
      const done = !!log?.done;
      const note = done ? "Tantangan" : c.kind === "slots" ? `Tantangan · ${log?.slots.length ?? 0}/${c.slots.length}` : c.kind === "number" && log?.value ? `Tantangan · ${fmtVal(log.value, c.unit)}` : "Tantangan";
      // Yang baru saja tuntas seluruhnya tidak dibatalkan dari sini.
      const tick: PlanItem["tick"] =
        c.status !== "active"
          ? undefined
          : c.kind === "slots"
            ? { t: "tantangan", parts: c.slots.map((s) => ({ k: s.k, t: s.t })), on: log?.slots ?? [] }
            : c.kind === "number"
              ? { t: "tantangan", value: log?.value ?? 0, ...(done ? {} : { hint: `Ketuk bila sudah ${fmtVal(c.target ?? 1, c.unit)}` }) }
              : { t: "tantangan" };
      return { id: c.id, title: `${c.emoji} ${c.title}`, done, href: `/tantangan#tantangan-${c.id}`, note, tick };
    });
  for (const h of steadyHabits(habits, ch.items)) items.push({ id: h.id, title: `${h.emoji} ${h.name}`, done: on.has(h.id), href: `/today#kebiasaan-${h.id}`, tick: { t: "kebiasaan" } });
  for (const r of am?.ready ? rowsToday(am.rows, today) : []) {
    // Centangnya milik Tantangan atau Kebiasaan yang sama: sudah ada di atas.
    if (r.dari && r.dari.t !== "quran") continue;
    const done = isRowDone(r);
    if (isSantai(r.set_key) && !done) continue;
    const parts = partsOf(r.set_key);
    items.push({ id: r.id, title: `${emojiOf(r.set_key)} ${titleFor(r.set_key, ik?.own ?? [])}`, done, href: "/amalan?tab=amalanku", note: parts && !done ? `Amalanku · ${r.slots.length}/${parts.length}` : "Amalanku", tick: r.dari?.t === "quran" && done ? undefined : { t: "amalan", ...(parts ? { parts: parts.map((p) => ({ k: p.k, t: p.t })), on: r.slots } : {}) } });
  }
  // Ibadah yang dikerjakan di luar daftar.
  if (!items.some((i) => i.done && i.note?.startsWith("Amalanku")))
    for (const s of sources) if (s.kind === "kebiasaan" && s.src.startsWith("ibadah")) items.push({ id: `src-${s.src}`, title: sourceText(s), done: true, href: "/amalan" });
  return items;
}

async function syukurCount(from: string, today: string): Promise<Map<string, number>> {
  if (isDemoMode) return new Map();
  const { user } = await getMe();
  const db = await createClient();
  const { data } = await db.from("gratitude_entries").select("entry_date, items").eq("user_id", user?.id ?? "").gte("entry_date", from).lte("entry_date", today);
  return new Map(((data ?? []) as { entry_date: string; items: string[] | null }[]).map((r) => [r.entry_date, (r.items ?? []).filter((x) => x?.trim()).length]));
}

async function uang(today: string, reported: boolean): Promise<PlanItem[]> {
  const due = await getDueSoon(0).catch(() => ({ list: [] as Awaited<ReturnType<typeof getDueSoon>>["list"] }));
  return [
    { id: "catat", title: reported ? "Uang hari ini sudah dicatat" : "Catat uang hari ini, atau tandai tidak ada uang", done: reported, href: reported ? "/keuangan" : "/today?isi=uang" },
    // Hanya yang harus Anda bayar. Uang yang ditunggu dari orang lain tidak bisa Anda selesaikan sendiri.
    ...due.list.filter((d) => d.kind !== "receivable" && d.due === today).map((d) => ({ id: d.id, title: `Bayar ${d.name}`, done: false, href: `/keuangan/tagihan${d.book_id ? `?b=${d.book_id}` : ""}`, note: "Jatuh tempo hari ini" })),
  ];
}

/** Daftar hari ini untuk 4 makanan. */
export const getFeedPlan = cache(async (): Promise<FeedPlan> => {
  const today = todayJakarta();
  const [cons, all] = await Promise.all([getConsistency(), getFoodSources().catch(() => [] as FoodSource[])]);
  const feed = cons.feed ?? NO_FEED;
  const sources = all.filter((s) => s.day === today);
  const [t, k, s, u, closes] = await Promise.all([tugas(today, sources), kebiasaan(today, sources), syukurCount(today, today), uang(today, feed.uang), getDayCloses()]);
  const n = Math.min(SYUKUR_N, s.get(today) ?? 0);
  const plan: FeedPlan = {
    rencana: planOf(t.items, feed.rencana, t.late),
    kebiasaan: planOf(k, feed.kebiasaan),
    syukur: planOf(Array.from({ length: SYUKUR_N }, (_, i) => ({ id: `s${i}`, title: `Hal ke-${i + 1} yang kamu syukuri`, done: i < n, href: "/kebiasaan?isi=syukur" })), feed.syukur),
    uang: planOf(u, feed.uang),
  };
  const shut = closes?.find((c) => c.day === today);
  return shut ? (Object.fromEntries(FOODS.map((f) => [f.key, closedPlan(plan[f.key], shut.totals[f.key])])) as FeedPlan) : plan;
});

/** Hari sebelumnya yang jadwalnya belum selesai: makanannya tidak ikut siap. Kunci "tanggal|makanan". */
async function unfinishedBefore(days: string[], today: string): Promise<Set<string>> {
  const out = new Set<string>();
  if (!days.length || isDemoMode) return out;
  const { user } = await getMe();
  if (!user) return out;
  const db = await createClient();
  const from = days.reduce((a, b) => (a < b ? a : b));
  const [plans, tasks, points, { habits, logs }, ch, cl, am, aml, ses, syukur] = await Promise.all([
    getDailyRange(todayJakarta(-29), todayJakarta(1)),
    getMyTeamTasks(today, todayJakarta(1)),
    getMyTeamItems(today, today),
    getHabitsToday(),
    getChallenges(),
    db.from("challenge_logs").select("challenge_id, log_date").eq("user_id", user.id).eq("done", true).gte("log_date", from).limit(500),
    getAmalanItems().catch(() => null),
    db.from("ikhtiar_amalan_logs").select("amalan_id, day, slots").eq("user_id", user.id).gte("day", from).limit(500),
    db.from("ikhtiar_sessions").select("set_key, day").eq("user_id", user.id).eq("status", "done").gte("day", from).limit(500),
    syukurCount(from, today),
  ]);
  const did = new Set(((cl.data ?? []) as { challenge_id: string; log_date: string }[]).map((l) => `${l.challenge_id}|${l.log_date}`));
  const ticked = new Set(logs.map((l) => `${l.habit_id}|${l.log_date}`));
  const slots = new Map(((aml.data ?? []) as { amalan_id: string; day: string; slots: string[] | null }[]).map((l) => [`${l.amalan_id}|${l.day}`, l.slots ?? []]));
  const read = new Set(((ses.data ?? []) as { set_key: string; day: string }[]).map((l) => `${l.set_key}|${l.day}`));
  const steady = steadyHabits(habits, ch.items) as ((typeof habits)[number] & { created_at?: string })[];
  for (const d of days) {
    const open =
      plans.some((a) => a.action_date === d && statusOf(a) === "open") ||
      tasks.some((t) => t.status === "open" && (t.plan_date === d || t.due_date === d)) ||
      points.some((i) => !i.done && i.plan_date === d);
    if (open) out.add(`${d}|rencana`);
    const habitOpen =
      steady.some((h) => (!h.created_at || jktDay(h.created_at) <= d) && !ticked.has(`${h.id}|${d}`)) ||
      ch.items.some((c) => c.status === "active" && c.start_date <= d && c.resumed_on <= d && scheduled(c, d) && !did.has(`${c.id}|${d}`)) ||
      (am ?? []).some((r) => {
        const deed = r.set_key.startsWith("a:") ? deedOf(r.set_key) : undefined;
        // Amalan yang isinya dari Tantangan, Kebiasaan, atau Al-Qur'an sudah dinilai dari sumbernya.
        if (isSantai(r.set_key) || deed?.tpl || deed?.key === "tilawah" || (deed && nextDay(deed, d) !== d)) return false;
        const got = slots.get(`${r.id}|${d}`) ?? [];
        return !isRowDone({ set_key: r.set_key, slots: read.has(`${r.set_key}|${d}`) ? [...got, "x"] : got });
      });
    if (habitOpen) out.add(`${d}|kebiasaan`);
    if ((syukur.get(d) ?? 0) < SYUKUR_N) out.add(`${d}|syukur`);
  }
  return out;
}

/** Makanan yang benar-benar boleh disuapkan. Dipakai Taman, pop-up, dan feedTumbu, supaya tidak ada yang berbeda. */
export const getMeals = cache(async (): Promise<PlannedMeals> => {
  const cons = await getConsistency();
  if (!cons.meals) return { plan: null };
  const today = todayJakarta();
  const isFood = (k: string): k is FoodKey => FOODS.some((f) => f.key === k);
  const old = [...new Set(cons.meals.waiting.filter((w) => w.day !== today && w.day >= PLAN_FROM && isFood(w.kind)).map((w) => w.day))];
  const [plan, blocked, closes] = await Promise.all([getFeedPlan(), unfinishedBefore(old, today), getDayCloses()]);
  // Hari yang ditutup: yang separuhnya selesai tetap boleh. Tugas yang dipindah tidak membuat harinya dianggap beres.
  const past = (day: string, kind: FoodKey) => {
    const c = closes?.find((x) => x.day === day);
    return !!c?.foods.includes(kind) || (!(kind === "rencana" && c?.moved.length) && !blocked.has(`${day}|${kind}`));
  };
  const waiting = cons.meals.waiting.filter((w) => !isFood(w.kind) || (w.day === today ? plan[w.kind].ready : past(w.day, w.kind)));
  return { meals: { ...cons.meals, waiting }, plan, close: closes ? { can: hourJakarta() >= CLOSE_HOUR, closed: closes.some((c) => c.day === today) } : undefined };
});

/** Makanan hari ini yang sudah siap atau sudah disuapkan, untuk pop-up "sudah siap". */
export const readyFeed = ({ meals, plan }: PlannedMeals, feed: Feed): Feed =>
  plan && meals ? (Object.fromEntries(FOODS.map((f) => [f.key, plan[f.key].ready || meals.today.includes(f.key)])) as Feed) : feed;
