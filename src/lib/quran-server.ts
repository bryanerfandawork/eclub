import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getAccount, getLimit, getSettings, isAdmin, quranOn } from "./plans";
import { getFaith } from "./ikhtiar-server";
import { todayJakarta } from "./format";
import { EMPTY, started, type Lain, type Log, type Mark, type QData, type QLimits } from "./quran";

/** Al-Qur'an boleh dibuka? Disembunyikan di Admin > Paket = hanya admin yang masih melihatnya. */
export const quranOpen = cache(async (): Promise<boolean> => quranOn(await getSettings()) || isAdmin((await getAccount()).role));

/** Ajakan membaca di halaman lain hanya untuk Islam (bawaan saat belum memilih). */
export const quranShown = cache(async (): Promise<boolean> => {
  if (!(await quranOpen())) return false;
  const f = await getFaith();
  return !f || f === "islam";
});

/** Ikon Al-Qur'an di Hari ini: hanya yang sudah memilih Islam, atau sudah pernah membacanya di sini. */
export const quranIcon = cache(async (): Promise<boolean> => {
  if (!(await quranShown())) return false;
  if ((await getFaith()) === "islam") return true;
  const d = await getQuran();
  return !!d && started(d);
});

export const getQuranLimits = cache(async (): Promise<QLimits> => {
  if (isDemoMode || isAdmin((await getAccount()).role)) return { full: true, marks: null };
  const [full, marks] = await Promise.all([getLimit("quran_full"), getLimit("quran_marks")]);
  return { full: full !== 0, marks };
});

type Row = { stop_s: number | null; stop_a: number | null; stop_at: string | null; last_s: number | null; last_a: number | null; last_at: string | null; /** Baru ada sesudah SQL 175. */ lain?: Lain[] | null; goal: number; finish_on: string | null; paused_until: string | null; prefs_at: string | null; read_pages: number[] | null; round: number; khatam: number };
type SRow = { id: string; day: string; started_at: string; ended_at: string; from_s: number; from_a: number; to_s: number; to_a: number; pages: number[]; marked: boolean };
const iso = (t: string) => new Date(t).toISOString();
const pos = (s: number | null, a: number | null, at: string | null) => (s && a && at ? { s, a, at: iso(at) } : null);

/** Catatan membaca di akun. null = SQL 145 belum dijalankan. Gratis: riwayat 7 hari. */
export const getQuran = cache(async (): Promise<QData | null> => {
  if (isDemoMode) return null;
  const { user } = await getMe();
  if (!user) return null;
  const db = await createClient();
  const { full } = await getQuranLimits();
  const [st, ses, mk] = await Promise.all([
    db.from("quran_state").select("*").eq("user_id", user.id).maybeSingle(),
    db.from("quran_sessions").select("*").eq("user_id", user.id).gte("day", full ? "2000-01-01" : todayJakarta(-6)).order("day", { ascending: false }).order("ended_at", { ascending: false }).limit(full ? 1000 : 200),
    db.from("quran_marks").select("s, a, note, updated_at").eq("user_id", user.id).limit(1000),
  ]);
  if (st.error || ses.error || mk.error) return null;
  const r = st.data as Row | null;
  const logs: Log[] = ((ses.data ?? []) as SRow[]).map((x) => ({ id: x.id, day: x.day, start: iso(x.started_at), end: iso(x.ended_at), f: [x.from_s, x.from_a], t: [x.to_s, x.to_a], p: x.pages ?? [], m: x.marked }));
  const marks: Mark[] = ((mk.data ?? []) as { s: number; a: number; note: string | null; updated_at: string }[]).map((m) => ({ s: m.s, a: m.a, note: m.note, at: iso(m.updated_at) }));
  const base: QData = { ...EMPTY, uid: user.id, logs, marks };
  if (!r) return base;
  return { ...base, stop: pos(r.stop_s, r.stop_a, r.stop_at), last: pos(r.last_s, r.last_a, r.last_at), lain: Array.isArray(r.lain) ? r.lain : [], goal: r.goal, finish: full ? r.finish_on : null, paused: r.paused_until, prefsAt: r.prefs_at ? iso(r.prefs_at) : "", round: r.round, read: r.read_pages ?? [], khatam: r.khatam };
});
