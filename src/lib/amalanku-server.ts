import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getLimit, getAccount, isAdmin } from "./plans";
import { getChallenges } from "./challenge-server";
import { getHabitsToday } from "./assistant";
import { getDreams } from "./data";
import { getQuran } from "./quran-server";
import { pagesOn } from "./quran";
import { getFaith, getIkhtiar } from "./ikhtiar-server";
import { getDueSoon } from "./networth-server";
import { catOfDream, templateOf } from "./challenge";
import { inFaith, ownIn, setTitle } from "./ikhtiar";
import { deedOf, isWaktu, nextDay } from "./deeds";
import { hajatOf, hajatOfGoal, type HajatKey } from "./hajat";
import { todayJakarta } from "./format";
import { partsOf, sameTpl, type AmalanItem, type AmalanRow, type AmalankuState, type Dari } from "./amalanku";

export const getAmalanLimit = cache(async (): Promise<number | null> => {
  if (isDemoMode) return null;
  const [n, acc] = await Promise.all([getLimit("ikhtiar_amalan"), getAccount()]);
  return isAdmin(acc.role) ? null : n;
});

/** Baris Amalanku yang aktif dan cocok dengan agama sekarang. null = SQL 149 belum dijalankan. */
export const getAmalanItems = cache(async (): Promise<AmalanItem[] | null> => {
  if (isDemoMode)
    return [
      { id: "44444444-4444-4444-8444-444444444441", set_key: "a:sholat5", waktu: "sholat", target: null, hajat: "rezeki", dream_id: null },
      { id: "44444444-4444-4444-8444-444444444442", set_key: "a:dhuha", waktu: "pagi", target: null, hajat: "rezeki", dream_id: null },
      { id: "44444444-4444-4444-8444-444444444443", set_key: "r:istighfar100", waktu: "malam", target: 100, hajat: "rezeki", dream_id: null },
      { id: "44444444-4444-4444-8444-444444444444", set_key: "a:puasa_senin_kamis", waktu: "petang", target: null, hajat: null, dream_id: null },
    ];
  const { user } = await getMe();
  if (!user) return null;
  const db = await createClient();
  const [{ data, error }, faith, own] = await Promise.all([
    db.from("ikhtiar_amalan").select("id, set_key, waktu, target, hajat, dream_id").eq("user_id", user.id).eq("active", true).order("created_at").limit(200),
    getFaith(),
    db.from("ikhtiar_items").select("*").eq("user_id", user.id).limit(200),
  ]);
  if (error) return null;
  const mine = ownIn(faith, own.data ?? []);
  return ((data ?? []) as AmalanItem[]).filter((r) => isWaktu(r.waktu) && inFaith(faith, r.set_key) && setTitle(r.set_key, mine));
});

/** Tantangan atau Kebiasaan yang sedang berjalan dan isinya sama, supaya tidak dicentang dua kali. */
export const getSources = cache(async (): Promise<(key: string) => { dari: Dari; slots: string[] }> => {
  const day = todayJakarta();
  const [ch, hb, q] = await Promise.all([getChallenges(), getHabitsToday(), getQuran()]);
  return (key) => {
    const d = key.startsWith("a:") ? deedOf(key) : undefined;
    if (!d) return { dari: null, slots: [] };
    const c = d.tpl ? ch.items.find((x) => (x.status === "active" || (x.status === "done" && !x.celebrated_at)) && sameTpl(d.tpl, x.tpl)) : undefined;
    if (c) {
      const log = c.logs[day];
      const parts = partsOf(key);
      return { dari: { t: "tantangan", id: c.id, kind: c.kind, target: Number(c.target ?? 1), value: Number(log?.value ?? 0) }, slots: parts ? (log?.slots ?? []) : log?.done ? ["x"] : [] };
    }
    const names = [d.name, templateOf(d.tpl)?.title].filter(Boolean).map((x) => x!.toLowerCase());
    const h = hb.habits.find((x) => names.includes(x.name.trim().toLowerCase()));
    if (h && !d.parts) return { dari: { t: "kebiasaan", id: h.id }, slots: hb.logs.some((l) => l.habit_id === h.id && l.log_date === day) ? ["x"] : [] };
    if (d.key === "tilawah" && q && pagesOn(q.logs, day) > 0) return { dari: { t: "quran" }, slots: ["x"] };
    return { dari: null, slots: [] };
  };
});

export const getAmalanku = cache(async (): Promise<AmalankuState> => {
  const day = todayJakarta();
  const [items, limit, src, dreams] = await Promise.all([getAmalanItems(), getAmalanLimit(), getSources(), getDreams()]);
  const span = limit === null ? 30 : 7;
  const from = todayJakarta(1 - span);
  const on = new Set<string>();
  const manual = new Map<string, string[]>();
  const read = new Set<string>();
  if (isDemoMode) {
    for (const n of [-6, -5, -3, -2, -1]) on.add(todayJakarta(n));
    manual.set("44444444-4444-4444-8444-444444444442", ["x"]);
  } else if (items) {
    const { user } = await getMe();
    const db = await createClient();
    const [logs, ses] = await Promise.all([
      db.from("ikhtiar_amalan_logs").select("amalan_id, day, slots").eq("user_id", user!.id).gte("day", from).limit(1000),
      db.from("ikhtiar_sessions").select("set_key, day").eq("user_id", user!.id).eq("status", "done").gte("day", from).limit(1000),
    ]);
    for (const l of logs.data ?? []) {
      on.add(l.day as string);
      if (l.day === day) manual.set(l.amalan_id as string, l.slots as string[]);
    }
    for (const s of ses.data ?? []) {
      on.add(s.day as string);
      if (s.day === day) read.add(s.set_key as string);
    }
  }
  const rows: AmalanRow[] = (items ?? []).map((i) => {
    const s = src(i.set_key);
    // Tantangan dan Kebiasaan adalah sumber utamanya. Selain itu gabungan centang sendiri dan yang terbaca otomatis.
    const slots = s.dari && s.dari.t !== "quran" ? s.slots : [...new Set([...(manual.get(i.id) ?? []), ...s.slots, ...(read.has(i.set_key) ? ["x"] : [])])];
    const d = i.set_key.startsWith("a:") ? deedOf(i.set_key) : undefined;
    return { ...i, slots, dari: s.dari, next: d ? nextDay(d, day) : day, dream: dreams.find((x) => x.id === i.dream_id)?.title ?? null };
  });
  if (rows.some((r) => r.slots.length)) on.add(day);
  return { ready: !!items, day, rows, limit, days: Array.from({ length: span }, (_, n) => todayJakarta(n + 1 - span)).map((d) => ({ day: d, on: on.has(d) })) };
});

export type SaranSumber = { hajat: HajatKey; /** "Mimpimu: Punya mobil" */ from: string; dream?: string };
/** Saran dari yang sudah diisi member: mimpi, suasana hati di Jurnal Syukur, dan tagihan. Diary sengaja tidak dibaca di sini. */
export const getSaran = cache(async (): Promise<SaranSumber[]> => {
  const faith = (await getFaith()) ?? "islam";
  const day = todayJakarta();
  const [dreams, due, mood] = await Promise.all([
    getDreams(),
    getDueSoon(7).catch(() => ({ list: [] as unknown[] })),
    isDemoMode ? Promise.resolve(null) : getMe().then(async ({ user }) => (user ? ((await (await createClient()).from("gratitude_entries").select("mood").eq("user_id", user.id).eq("entry_date", day).maybeSingle()).data?.mood as number | null) : null)),
  ]);
  const out: SaranSumber[] = [];
  if (mood && mood <= 2) out.push({ hajat: "sedih", from: "Suasana hatimu hari ini" });
  for (const d of dreams.filter((x) => x.status === "active").slice(0, 6)) out.push({ hajat: hajatOfGoal(d.title, catOfDream(d), faith)[0], from: `Mimpimu: ${d.title}`, dream: d.id });
  if (due.list.length) out.push({ hajat: "utang", from: "Tagihan yang segera jatuh tempo" });
  const seen = new Set<string>();
  return out.filter((s) => hajatOf(s.hajat) && !seen.has(s.hajat) && seen.add(s.hajat)).slice(0, 5);
});

/** Yang dibutuhkan kartu saran di halaman lain. */
export const getHajatCtx = cache(async () => {
  const [faith, items, limit, ik] = await Promise.all([getFaith(), getAmalanItems(), getAmalanLimit(), getIkhtiar()]);
  return { faith: faith ?? ("islam" as const), /** false = belum memilih agama: kartu saran meminta memilih dulu. */ chosen: !!faith, ready: !!items, mine: (items ?? []).map((i) => i.set_key), left: limit === null ? null : Math.max(0, limit - (items?.length ?? 0)), own: ownIn(faith, ik.own) };
});
export type HajatCtx = Awaited<ReturnType<typeof getHajatCtx>>;
