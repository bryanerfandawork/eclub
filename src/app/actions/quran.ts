"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";
import { todayJakarta } from "@/lib/format";
import { claimAmalanPoints } from "@/lib/amalan-server";
import { getQuran, getQuranLimits, quranOpen } from "@/lib/quran-server";
import { EMPTY, PAGES, gabung, gabungLain, keyOf, pagesOn, validAyat, type Lain, type Log, type Mark, type Pos, type QData, type QLimits } from "@/lib/quran";
import { addPagesToChallenge } from "./challenge";

/** ready false = catatan tetap di HP (SQL 145 belum dijalankan atau mode demo). */
export type SyncResult = { ok: boolean; open: boolean; ready: boolean; uid: string; limits: QLimits; data: QData | null; points?: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const pages = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).filter((p) => Number.isInteger(p) && p >= 1 && p <= PAGES) as number[])].sort((a, b) => a - b);

/** Isian dari HP tidak dipercaya begitu saja: bentuk, batas, dan jamnya dirapikan dulu. */
function bersih(raw: QData): QData {
  const now = Date.now();
  // Jam HP yang terlalu maju tidak boleh mengalahkan catatan dari HP lain selamanya.
  const time = (v: unknown) => {
    const t = Date.parse(String(v ?? ""));
    return Number.isFinite(t) ? new Date(Math.min(t, now)).toISOString() : "";
  };
  const date = (v: unknown, min: string, max: string) => (DATE.test(String(v)) && Number.isFinite(Date.parse(String(v))) && String(v) >= min && String(v) <= max ? String(v) : null);
  const pos = (v: Pos | null | undefined): Pos | null => (v && validAyat(v.s, v.a) && time(v.at) ? { s: v.s, a: v.a, at: time(v.at) } : null);
  const int = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v)) || min));
  const today = todayJakarta();
  const logs: Log[] = [];
  for (const l of list(raw.logs).slice(0, 200) as unknown as Log[]) {
    const [start, end] = [time(l.start), time(l.end)];
    const day = date(l.day, todayJakarta(-60), today);
    if (!UUID.test(String(l.id)) || !start || !end || !day || !Array.isArray(l.f) || !Array.isArray(l.t) || !validAyat(l.f[0], l.f[1]) || !validAyat(l.t[0], l.t[1])) continue;
    logs.push({ id: l.id.toLowerCase(), day, start: start > end ? end : start, end, f: [l.f[0], l.f[1]], t: [l.t[0], l.t[1]], p: pages(l.p), m: !!l.m });
  }
  const marks: Mark[] = [];
  for (const m of list(raw.marks).slice(0, 1000) as unknown as Mark[]) if (validAyat(m.s, m.a) && time(m.at)) marks.push({ s: m.s, a: m.a, note: String(m.note ?? "").trim().slice(0, 1000) || null, at: time(m.at) });
  const lain = gabungLain([], (list(raw.lain).slice(0, 50) as unknown as Lain[]).flatMap((x) => {
    const p = pos(x);
    return p && validAyat(x.k, 1) ? [{ k: x.k, ...p }] : [];
  }));
  return {
    uid: "",
    stop: pos(raw.stop),
    last: pos(raw.last),
    lain,
    goal: int(raw.goal, 1, PAGES),
    finish: date(raw.finish, today, todayJakarta(1830)),
    paused: date(raw.paused, today, todayJakarta(60)),
    prefsAt: time(raw.prefsAt),
    round: int(raw.round, 1, 100_000),
    read: pages(raw.read),
    khatam: int(raw.khatam, 0, 10_000),
    marks,
    gone: list(raw.gone).slice(0, 1000).map((g) => ({ k: String(g.k), at: time(g.at) })).filter((g) => /^\d{1,3}:\d{1,3}$/.test(g.k) && g.at),
    logs,
  };
}

/** Samakan catatan HP dengan akun. Dipanggil saat halaman dibuka, beberapa detik sesudah ada perubahan, dan saat internet kembali. */
export async function syncQuran(hp: QData | null): Promise<SyncResult> {
  const none: SyncResult = { ok: true, open: true, ready: false, uid: "", limits: { full: true, marks: null }, data: null };
  if (isDemoMode) return none;
  const { user } = await getMe();
  if (!user) return { ...none, ok: false };
  const [open, limits, acc] = await Promise.all([quranOpen(), getQuranLimits(), getQuran()]);
  const base: SyncResult = { ok: true, open, ready: !!acc, uid: user.id, limits, data: acc };
  // Catatan HP milik akun lain (HP dipakai bergantian) tidak pernah masuk ke akun ini.
  if (!acc || !hp || !open || (hp.uid && hp.uid !== user.id)) return base;
  const h = bersih({ ...EMPTY, ...hp });
  const today = todayJakarta();
  const old = new Map(acc.marks.map((m) => [keyOf(m), m]));
  if (!limits.full) {
    h.finish = null;
    // Catatan lama dari masa Plus tidak ikut terhapus.
    h.marks = h.marks.map((m) => ({ ...m, note: old.get(keyOf(m))?.note ?? null }));
  }
  const next = gabung(acc, h);
  if (limits.marks !== null && next.marks.length > limits.marks) {
    const room = Math.max(0, limits.marks - next.marks.filter((m) => old.has(keyOf(m))).length);
    const add = new Set(next.marks.filter((m) => !old.has(keyOf(m))).sort((a, b) => a.at.localeCompare(b.at)).slice(0, room).map(keyOf));
    next.marks = next.marks.filter((m) => old.has(keyOf(m)) || add.has(keyOf(m)));
  }
  const db = await createClient();
  const now = new Date().toISOString();
  const known = new Map(acc.logs.map((l) => [l.id, l]));
  const logs = next.logs.filter((l) => h.logs.some((x) => x.id === l.id) && known.get(l.id)?.end !== l.end);
  const marks = next.marks.filter((m) => old.get(keyOf(m))?.at !== m.at);
  const gone = acc.marks.filter((m) => !next.marks.some((x) => keyOf(x) === keyOf(m)));
  const state = {
    user_id: user.id,
    stop_s: next.stop?.s ?? null, stop_a: next.stop?.a ?? null, stop_at: next.stop?.at ?? null,
    last_s: next.last?.s ?? null, last_a: next.last?.a ?? null, last_at: next.last?.at ?? null,
    goal: next.goal, ...(limits.full ? { finish_on: next.finish } : {}), paused_until: next.paused, prefs_at: next.prefsAt || null,
    round: next.round, read_pages: next.read, khatam: next.khatam, updated_at: now,
  };
  // Sebelum SQL 175 dijalankan kolom lain belum ada. Catatan yang lain tetap harus tersimpan.
  const simpanState = async () => {
    const r = await db.from("quran_state").upsert({ ...state, lain: next.lain });
    return r.error && ["PGRST204", "42703"].includes(r.error.code) ? db.from("quran_state").upsert(state) : r;
  };
  const res = await Promise.all([
    simpanState(),
    logs.length ? db.from("quran_sessions").upsert(logs.map((l) => ({ id: l.id, user_id: user.id, day: l.day, started_at: l.start, ended_at: l.end, from_s: l.f[0], from_a: l.f[1], to_s: l.t[0], to_a: l.t[1], pages: l.p, marked: l.m }))) : null,
    marks.length ? db.from("quran_marks").upsert(marks.map((m) => ({ user_id: user.id, s: m.s, a: m.a, note: m.note, updated_at: m.at }))) : null,
    ...gone.map((m) => db.from("quran_marks").delete().eq("user_id", user.id).eq("s", m.s).eq("a", m.a)),
  ]);
  const bad = res.find((r) => r?.error);
  if (bad?.error) {
    console.error("quran", bad.error.message);
    return { ...base, ok: false };
  }
  const before = pagesOn(acc.logs, today);
  const after = pagesOn(next.logs, today);
  let points = 0;
  if (after > before) {
    await addPagesToChallenge(after - before);
    if (!before) points = await claimAmalanPoints();
  }
  if (logs.length) for (const p of ["/amalan", "/today", "/dashboard"]) revalidatePath(p);
  return { ...base, points, data: { ...next, gone: [], logs: next.logs.map((l) => ({ ...l, n: undefined })) } };
}
