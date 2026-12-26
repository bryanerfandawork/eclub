"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";
import { getLimit } from "@/lib/plans";
import { todayJakarta } from "@/lib/format";
import { REVIEW_AI_KIND, countHabits, getChallengeLimits, getChallenges } from "@/lib/challenge-server";
import { CAT_KEYS, EMPTY_LOG, MAX_DAYS, addDays, goalFrom, isDone, isPrayer, isTime, BEFORE, templateOf, type Challenge, type ChallengeCat, type ChallengeKind, type Remind, type Slot } from "@/lib/challenge";
import type { Pause, Review } from "@/lib/challenge-review";
import { nearestRegency, posOfRegency } from "@/lib/regency-pos";

export type ChallengeResult = { ok: boolean; error?: string; id?: string; done?: boolean; count?: number; finished?: boolean; /** Batas kebiasaan paket penuh. */ full?: boolean };

const DEMO: ChallengeResult = { ok: false, error: "Mode demo: data belum bisa disimpan." };
const FAIL: ChallengeResult = { ok: false, error: "Belum tersimpan. Coba lagi sebentar." };
const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const notReady = (m: string): ChallengeResult => (/does not exist|schema cache|from_challenge/i.test(m) ? { ok: false, error: "Tantangan aktif setelah admin menjalankan SQL 116." } : FAIL);

type Db = Awaited<ReturnType<typeof createClient>>;

function refreshPages() {
  for (const p of ["/tantangan", "/today", "/dashboard", "/rutinitas"]) revalidatePath(p);
}

/** Masih boleh menambah tantangan yang berjalan? null = boleh. */
async function overLimit(db: Db): Promise<string | null> {
  const { max } = await getChallengeLimits();
  if (max === null) return null;
  const { count, error } = await db.from("challenges").select("id", { count: "exact", head: true }).eq("status", "active");
  if (error) return notReady(error.message).error!;
  if ((count ?? 0) < max) return null;
  return `Paketmu bisa menjalankan ${max} tantangan sekaligus. Selesaikan atau jeda salah satu dulu, atau naikkan paket.`;
}

export type NewChallenge = {
  tpl: string | null;
  title?: string;
  emoji?: string;
  category?: ChallengeCat;
  kind?: ChallengeKind;
  unit?: string;
  target?: number;
  /** Nama waktu untuk jenis "beberapa kali sehari" buatan sendiri. */
  slots?: { t: string; h: number }[];
  at?: number | null;
  weekdays?: number[];
  days: number;
  dreamId?: string | null;
  promise?: string;
  feel?: number | null;
  remind?: Remind;
};

/** Pengingat yang dikirim klien, dirapikan sesuai jenis tantangan dan batas paket. */
function cleanRemind(r: Remind | undefined, c: { tpl: string | null; kind: ChallengeKind }, max: number): Remind {
  if (!r) return {};
  const out: Remind = { on: !!r.on };
  if (isPrayer(c)) out.before = max > 1 && BEFORE.includes(Number(r.before)) ? Number(r.before) : 0;
  else if (c.kind !== "slots") out.times = [...new Set((r.times ?? []).filter(isTime))].slice(0, max).sort();
  return out;
}

/** Mulai tantangan baru (dari pilihan atau buatan sendiri). Hak paket diperiksa di sini. */
export async function createChallenge(i: NewChallenge): Promise<ChallengeResult> {
  if (isDemoMode) return DEMO;
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const t = i.tpl ? templateOf(i.tpl) : null;
  if (i.tpl && !t) return { ok: false, error: "Tantangan tidak dikenal." };
  const lim = await getChallengeLimits();
  if (!t && !lim.custom) return { ok: false, error: "Menulis tantangan sendiri terbuka di Plus. Pilih dulu dari daftar, ya." };

  const days = Math.round(Number(i.days));
  if (!(days >= 1 && days <= MAX_DAYS)) return { ok: false, error: "Lama tantangan 1 hari sampai 5 tahun." };
  if (lim.days !== null && days > lim.days) return { ok: false, error: `Paket Gratis sampai ${lim.days} hari per tantangan. Plus bebas: hari, bulan, atau tahun.` };

  const title = t ? t.title : clean(i.title, 60);
  if (!title) return { ok: false, error: "Tulis nama tantangannya." };
  const kind: ChallengeKind = t ? t.kind : i.kind === "number" || i.kind === "slots" ? i.kind : "check";
  const unit = kind === "number" ? (t ? (t.unit ?? null) : clean(i.unit, 16) || "kali") : null;
  const target = kind === "number" ? Number(i.target ?? t?.target ?? 0) : null;
  if (kind === "number" && !(target! > 0 && target! <= 1_000_000_000)) return { ok: false, error: "Isi target per hari, lebih dari 0." };
  let slots: Slot[] = [];
  if (kind === "slots") {
    slots = t
      ? (t.slots ?? [])
      : (i.slots ?? [])
          .map((s, n) => ({ k: `w${n + 1}`, t: clean(s.t, 20), h: Math.min(23, Math.max(0, Math.round(Number(s.h) || 0))) }))
          .filter((s) => s.t)
          .slice(0, 6);
    if (!slots.length) return { ok: false, error: "Isi minimal satu waktu." };
  }
  const wd = [...new Set((i.weekdays ?? t?.weekdays ?? []).map(Number).filter((d) => d >= 0 && d <= 6))].sort();
  const weekdays = wd.length && wd.length < 7 ? wd : null;
  const at = t ? (t.at ?? null) : i.at === null || i.at === undefined ? null : Math.min(23, Math.max(0, Math.round(Number(i.at) || 0)));
  const emoji = t ? t.emoji : clean(i.emoji, 8) || "🎯";
  const category = t ? t.cat : CAT_KEYS.includes(i.category as ChallengeCat) ? i.category! : "lainnya";
  const feel = Number(i.feel) >= 1 && Number(i.feel) <= 5 ? Math.round(Number(i.feel)) : null;

  const db = await createClient();
  const over = await overLimit(db);
  if (over) return { ok: false, error: over };
  const today = todayJakarta();
  let dream: string | null = null;
  if (i.dreamId) {
    const { data } = await db.from("dreams").select("id").eq("id", i.dreamId).eq("user_id", user.id).maybeSingle();
    dream = data?.id ?? null;
  }
  // Pakai Kebiasaan yang sudah ada bila namanya sama (tidak dobel), selain itu buat satu baris khusus tantangan.
  // Kebiasaan yang sedang dipakai tantangan lain tidak diambil lagi.
  const [{ data: mine, error: hErr }, { data: used }] = await Promise.all([
    db.from("habits").select("id, name, from_challenge").eq("archived", false),
    db.from("challenges").select("habit_id").in("status", ["active", "paused"]),
  ]);
  if (hErr) return notReady(hErr.message);
  const busy = new Set(((used ?? []) as { habit_id: string | null }[]).map((x) => x.habit_id));
  const same = ((mine ?? []) as { id: string; name: string; from_challenge: boolean }[]).find((h) => !busy.has(h.id) && h.name.trim().toLowerCase() === title.toLowerCase());
  let habit = same?.id ?? null;
  if (!habit) {
    const { data, error } = await db.from("habits").insert({ name: title, emoji, dream_id: dream, from_challenge: true }).select("id").single();
    if (error) return notReady(error.message);
    habit = data.id as string;
  }
  const { data: c, error } = await db
    .from("challenges")
    .insert({ tpl: t?.key ?? null, title, emoji, category, kind, unit, target, slots, weekdays, at_hour: at, goal_days: goalFrom(days, weekdays, today), start_date: today, resumed_on: today, dream_id: dream, habit_id: habit, promise: clean(i.promise, 200) || null, feel_before: feel, remind: cleanRemind(i.remind, { tpl: t?.key ?? null, kind }, lim.remind) })
    .select("id")
    .single();
  if (error) {
    if (!same) await db.from("habits").delete().eq("id", habit);
    return notReady(error.message);
  }
  // Kebiasaan lama yang hari ini sudah dicentang ikut terhitung sebagai hari pertama.
  if (same) {
    const { data: l } = await db.from("habit_logs").select("log_date").eq("habit_id", habit).eq("log_date", today).maybeSingle();
    if (l) await db.from("challenge_logs").insert({ challenge_id: c.id, log_date: today, done: true, value: target, slots: slots.map((s) => s.k) });
  }
  refreshPages();
  return { ok: true, id: c.id };
}

/**
 * Laporan harian. Klien mengirim keadaan lengkap hari itu (aman bila terkirim dua kali); "sudah cukup" dihitung di sini.
 * Hanya untuk hari ini atau kemarin. Trigger SQL 116 mencentang Kebiasaan dan menandai tantangan selesai.
 */
export async function logChallenge(i: { id: string; date: string; done?: boolean; value?: number | null; slots?: string[]; feel?: number | null; note?: string | null }): Promise<ChallengeResult> {
  const today = todayJakarta();
  if (isDemoMode) {
    // Mode demo: boleh dicoba, tapi tidak disimpan.
    const c = (await getChallenges()).items.find((x) => x.id === i.id);
    if (!c) return DEMO;
    const done = isDone(c, { done: !!i.done, value: i.value ?? null, slots: i.slots ?? [] });
    return { ok: true, done, count: c.done_count + (done ? 1 : 0), finished: false };
  }
  if (i.date !== today && i.date !== addDays(today, -1)) return { ok: false, error: "Laporan bisa diisi untuk hari ini atau kemarin." };
  const db = await createClient();
  const { data: c, error } = await db.from("challenges").select("id, kind, target, slots, status, start_date, celebrated_at").eq("id", i.id).maybeSingle();
  if (error) return notReady(error.message);
  if (!c) return { ok: false, error: "Tantangan tidak ditemukan." };
  if (c.status !== "active" && !(c.status === "done" && !c.celebrated_at)) return { ok: false, error: "Tantangan ini sedang tidak berjalan." };
  if (i.date < c.start_date) return { ok: false, error: "Tantangan ini belum dimulai di hari itu." };
  const slots = c.slots as Slot[];
  const value = i.value === null || i.value === undefined ? null : Math.min(1_000_000_000, Math.max(0, Number(i.value) || 0));
  const keys = (i.slots ?? []).filter((k) => slots.some((s) => s.k === k));
  const done = isDone({ kind: c.kind, target: Number(c.target), slots }, { done: !!i.done, value, slots: keys });
  const row: Record<string, unknown> = { challenge_id: c.id, log_date: i.date, done, value, slots: keys, updated_at: new Date().toISOString() };
  if (i.feel !== undefined) row.feel = Number(i.feel) >= 1 && Number(i.feel) <= 5 ? Math.round(Number(i.feel)) : null;
  if (i.note !== undefined) row.note = String(i.note ?? "").trim().slice(0, 500) || null;
  const up = await db.from("challenge_logs").upsert(row, { onConflict: "challenge_id,log_date" });
  if (up.error) return notReady(up.error.message);
  const [n, s] = await Promise.all([
    db.from("challenge_logs").select("log_date", { count: "exact", head: true }).eq("challenge_id", c.id).eq("done", true),
    db.from("challenges").select("status").eq("id", c.id).maybeSingle(),
  ]);
  // Tanpa revalidatePath supaya tombol langsung selesai; layar fokus memuat ulang data saat ditutup.
  return { ok: true, done, count: n.count ?? undefined, finished: s.data?.status === "done" };
}

/** Catat awal / akhir masa jeda, supaya evaluasi tidak menghitungnya sebagai hari terlewat. */
function withPause(review: unknown, p: Pause): Review {
  const r = (review ?? {}) as Review;
  const open = (r.pauses ?? []).map((x) => (x.to ? x : { ...x, to: p.from }));
  return { ...r, pauses: [...open, p].slice(-40) };
}

/** Jeda / lanjutkan. Selama dijeda tidak ada yang dihitung terlewat. */
export async function pauseChallenge(id: string, pause: boolean): Promise<ChallengeResult> {
  if (isDemoMode) return DEMO;
  const db = await createClient();
  if (!pause) {
    const over = await overLimit(db);
    if (over) return { ok: false, error: over };
  }
  const today = todayJakarta();
  const { data: c } = await db.from("challenges").select("review").eq("id", id).maybeSingle();
  const old = (c?.review ?? {}) as Review;
  const review = pause ? withPause(old, { from: today, to: null }) : { ...old, pauses: (old.pauses ?? []).map((p) => (p.to ? p : { ...p, to: today })) };
  const { error } = await db.from("challenges").update(pause ? { status: "paused", review } : { status: "active", resumed_on: today, review }).eq("id", id).eq("status", pause ? "active" : "paused");
  if (error) return notReady(error.message);
  refreshPages();
  return { ok: true };
}

/** Versi lebih ringan: target angka diturunkan, atau tulis langkah yang lebih kecil. Hitungan hari tetap. Bukan untuk ibadah wajib. */
export async function easeChallenge(id: string, v: { target?: number; title?: string }): Promise<ChallengeResult> {
  if (isDemoMode) return DEMO;
  const db = await createClient();
  const { data: c } = await db.from("challenges").select("id, tpl, kind, habit_id").eq("id", id).eq("status", "active").maybeSingle();
  if (!c) return { ok: false, error: "Tantangan tidak ditemukan." };
  if (templateOf(c.tpl)?.wajib) return { ok: false, error: "Tantangan ini tidak bisa dikurangi. Lanjutkan pelan-pelan, ya." };
  const patch: Record<string, unknown> = { resumed_on: todayJakarta() };
  if (c.kind === "number" && v.target !== undefined) {
    const n = Number(v.target);
    if (!(n > 0 && n <= 1_000_000_000)) return { ok: false, error: "Isi target lebih dari 0." };
    patch.target = n;
  }
  const title = clean(v.title, 60);
  if (title) patch.title = title;
  const { error } = await db.from("challenges").update(patch).eq("id", id);
  if (error) return notReady(error.message);
  if (title && c.habit_id) await db.from("habits").update({ name: title }).eq("id", c.habit_id).eq("from_challenge", true);
  refreshPages();
  return { ok: true };
}

/** Kebiasaan khusus tantangan tidak dipantau lagi (riwayat centang tetap ada). Yang sudah pernah dijadikan kebiasaan tetap tidak disentuh. */
const releaseHabit = async (db: Db, habit: string | null) => {
  if (!habit) return;
  const { count, error } = await db.from("challenges").select("id", { count: "exact", head: true }).eq("habit_id", habit).eq("review->>kept", "true");
  if (!error && !count) await db.from("habits").update({ archived: true }).eq("id", habit).eq("from_challenge", true);
};

/** Hentikan. Riwayat tetap tersimpan. */
export async function stopChallenge(id: string): Promise<ChallengeResult> {
  if (isDemoMode) return DEMO;
  const db = await createClient();
  const { data, error } = await db.from("challenges").update({ status: "stopped", finished_at: new Date().toISOString() }).eq("id", id).in("status", ["active", "paused"]).select("habit_id").maybeSingle();
  if (error) return notReady(error.message);
  if (!data) return { ok: false, error: "Tantangan tidak ditemukan." };
  await releaseHabit(db, data.habit_id);
  refreshPages();
  return { ok: true };
}

/** Mulai lagi dari hari pertama. Perjalanan yang lama tersimpan di riwayat. */
export async function restartChallenge(id: string): Promise<ChallengeResult> {
  if (isDemoMode) return DEMO;
  const db = await createClient();
  const { data: c, error } = await db.from("challenges").select("*").eq("id", id).in("status", ["active", "paused"]).maybeSingle();
  if (error) return notReady(error.message);
  if (!c) return { ok: false, error: "Tantangan tidak ditemukan." };
  const o = c as Challenge;
  if (o.status === "paused") {
    const over = await overLimit(db);
    if (over) return { ok: false, error: over };
  }
  const today = todayJakarta();
  const stop = await db.from("challenges").update({ status: "stopped", finished_at: new Date().toISOString() }).eq("id", id);
  if (stop.error) return notReady(stop.error.message);
  const { tpl, title, emoji, category, kind, unit, target, slots, weekdays, at_hour, goal_days, dream_id, habit_id, promise, feel_before, remind } = o;
  const ins = await db
    .from("challenges")
    .insert({ tpl, title, emoji, category, kind, unit, target, slots, weekdays, at_hour, goal_days, dream_id, habit_id, promise, feel_before, remind: remind ?? {}, start_date: today, resumed_on: today })
    .select("id")
    .single();
  if (ins.error) {
    // Kembalikan yang lama supaya tidak ada tantangan yang hilang.
    await db.from("challenges").update({ status: o.status, finished_at: null }).eq("id", id);
    return notReady(ins.error.message);
  }
  refreshPages();
  return { ok: true, id: ins.data.id };
}

/**
 * Setelah selesai: lanjut lebih lama (hitungan diteruskan), jadikan kebiasaan harian, atau cukup sampai di sini.
 * Perasaan akhir + dampak yang terasa disimpan di `review` (dipakai evaluasi).
 */
export async function closeChallenge(id: string, i: { next: "extend" | "habit" | "end"; goal?: number; target?: number; feel?: number | null; impact?: string }): Promise<ChallengeResult> {
  if (isDemoMode) return DEMO;
  const db = await createClient();
  const { data: c, error } = await db.from("challenges").select("id, kind, category, title, emoji, dream_id, goal_days, habit_id, review, finished_at").eq("id", id).eq("status", "done").is("celebrated_at", null).maybeSingle();
  if (error) return notReady(error.message);
  if (!c) return { ok: false, error: "Tantangan ini sudah ditutup." };
  const now = new Date().toISOString();
  const review = { ...(c.review as Record<string, unknown>), feel_after: Number(i.feel) >= 1 && Number(i.feel) <= 5 ? Math.round(Number(i.feel)) : null, impact: String(i.impact ?? "").trim().slice(0, 500) || null, at: now };
  const patch: Record<string, unknown> = { celebrated_at: now, review };
  if (i.next === "extend") {
    const goal = Math.round(Number(i.goal));
    const { days } = await getChallengeLimits();
    if (!(goal > c.goal_days && goal <= MAX_DAYS)) return { ok: false, error: "Pilih lama yang lebih panjang dari sebelumnya." };
    if (days !== null && goal > days) return { ok: false, error: `Paket Gratis sampai ${days} hari. Lanjut lebih lama terbuka di Plus.` };
    const over = await overLimit(db);
    if (over) return { ok: false, error: over };
    Object.assign(patch, { status: "active", goal_days: goal, finished_at: null, resumed_on: todayJakarta(1) });
    // Hari antara selesai dan memilih lanjut bukan hari terlewat.
    const ended = new Date(c.finished_at ?? now).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    patch.review = withPause(review, { from: addDays(ended, 1), to: todayJakarta(1) });
    if (c.kind === "number" && Number(i.target) > 0 && Number(i.target) <= 1_000_000_000) patch.target = Number(i.target);
  } else if (i.next === "habit") {
    const limit = await getLimit("habits");
    const { data: h } = c.habit_id ? await db.from("habits").select("id, from_challenge, archived").eq("id", c.habit_id).maybeSingle() : { data: null };
    // Kebiasaan yang memang sudah ada sebelum tantangan (from_challenge = false) sudah terhitung, jadi tidak diperiksa lagi.
    const fresh = !h || h.archived || h.from_challenge;
    if (limit !== null && fresh && (await countHabits(db)) >= limit) return { ok: false, full: true, error: `Paket Gratis bisa memantau ${limit} kebiasaan tetap. Arsipkan salah satu dulu, atau buka Plus untuk tanpa batas.` };
    // Ibadah tetap bertanda from_challenge: momen otomatis Linimasa melewatkan baris bertanda ini.
    const mark = { from_challenge: c.category === "ibadah", archived: false };
    const saved = h
      ? await db.from("habits").update(mark).eq("id", h.id)
      : await db.from("habits").insert({ name: c.title, emoji: c.emoji, dream_id: c.dream_id, ...mark }).select("id").single();
    if (saved.error) return notReady(saved.error.message);
    if (!h && saved.data) patch.habit_id = (saved.data as unknown as { id: string }).id;
    patch.review = { ...review, kept: true };
  }
  const up = await db.from("challenges").update(patch).eq("id", id);
  if (up.error) return notReady(up.error.message);
  if (i.next === "end") await releaseHabit(db, c.habit_id);
  refreshPages();
  return { ok: true };
}

/** Hapus dari riwayat (yang sudah selesai / dihentikan). */
export async function deleteChallenge(id: string): Promise<ChallengeResult> {
  if (isDemoMode) return DEMO;
  const db = await createClient();
  const { error } = await db.from("challenges").delete().eq("id", id).in("status", ["done", "stopped"]);
  if (error) return notReady(error.message);
  await db.from("ai_notes").delete().eq("kind", REVIEW_AI_KIND).eq("period", id);
  refreshPages();
  return { ok: true };
}

/** Evaluasi sendiri setelah tantangan ditutup: perasaan, yang berubah, rencana selanjutnya. */
export async function saveReview(id: string, i: { feel?: number | null; impact?: string; plan?: string }): Promise<ChallengeResult> {
  if (isDemoMode) return DEMO;
  const db = await createClient();
  const { data: c, error } = await db.from("challenges").select("review").eq("id", id).in("status", ["done", "stopped"]).maybeSingle();
  if (error) return notReady(error.message);
  if (!c) return { ok: false, error: "Tantangan tidak ditemukan." };
  const text = (v: unknown) => String(v ?? "").trim().slice(0, 500) || null;
  const review: Review = { ...((c.review ?? {}) as Review), feel_after: Number(i.feel) >= 1 && Number(i.feel) <= 5 ? Math.round(Number(i.feel)) : null, impact: text(i.impact), plan: text(i.plan) };
  const up = await db.from("challenges").update({ review }).eq("id", id);
  if (up.error) return notReady(up.error.message);
  revalidatePath(`/tantangan/${id}`);
  return { ok: true };
}

/** Jalani lagi tantangan yang sudah ditutup dengan lama / target baru. Hak paket diperiksa di createChallenge. */
export async function repeatChallenge(id: string, i: { days: number; target?: number }): Promise<ChallengeResult> {
  if (isDemoMode) return DEMO;
  const db = await createClient();
  const { data, error } = await db.from("challenges").select("*").eq("id", id).in("status", ["done", "stopped"]).maybeSingle();
  if (error) return notReady(error.message);
  if (!data) return { ok: false, error: "Tantangan tidak ditemukan." };
  const o = data as Challenge;
  return createChallenge({
    tpl: templateOf(o.tpl) ? o.tpl : null, title: o.title, emoji: o.emoji, category: o.category, kind: o.kind, unit: o.unit ?? undefined, target: i.target ?? (o.target === null ? undefined : Number(o.target)),
    slots: o.slots, at: o.at_hour, weekdays: o.weekdays ?? undefined, days: i.days, dreamId: o.dream_id, promise: o.promise ?? undefined, remind: o.remind ?? undefined,
  });
}

/**
 * Isian dari fitur lain mengisi tantangan yang sama, supaya tidak menulis dua kali: dzikir di Game Doa, tabungan mimpi,
 * laporan uang, dan pelajaran yang selesai. Yang hari ini sudah terisi dibiarkan. Tidak pernah menggagalkan fitur asalnya.
 */
async function fillToday(tpl: "dzikir" | "nabung" | "catat_uang" | "kelas" | "tilawah", add?: number, evenDone = false): Promise<void> {
  if (isDemoMode) return;
  try {
    const db = await createClient();
    const today = todayJakarta();
    const { data: c } = await db.from("challenges").select("id").eq("tpl", tpl).eq("status", "active").limit(1).maybeSingle();
    if (!c) return;
    const { data: l } = await db.from("challenge_logs").select("value, done").eq("challenge_id", c.id).eq("log_date", today).maybeSingle();
    if (l?.done && !evenDone) return;
    await logChallenge(add ? { id: c.id, date: today, value: Number(l?.value ?? 0) + add } : { id: c.id, date: today, done: true });
  } catch {}
}

/** Dzikir dari Game Doa & Afirmasi ikut menambah hitungan tantangan dzikir hari ini. */
export async function addDzikirToChallenge(said: number): Promise<void> {
  if (said > 0) await fillToday("dzikir", Math.min(1000, Math.round(said)), true);
}

/** Halaman Al-Qur'an yang selesai dibaca ikut menambah tantangan Tilawah hari ini. */
export async function addPagesToChallenge(pages: number): Promise<void> {
  if (pages > 0) await fillToday("tilawah", Math.min(604, Math.round(pages)), true);
}

/** Menabung untuk mimpi di Keuangan = tantangan "Nabung setiap hari" ikut terisi. */
export async function addSavingToChallenge(amount: number): Promise<void> {
  if (amount > 0) await fillToday("nabung", Math.round(amount));
}

/** Laporan uang hari ini lengkap = tantangan "Catat semua pengeluaran" ikut tercentang. */
export async function markMoneyChallenge(): Promise<void> {
  await fillToday("catat_uang");
}

/** Satu pelajaran selesai = tantangan "Belajar 15 menit" ikut tercentang. */
export async function markLessonChallenge(): Promise<void> {
  await fillToday("kelas");
}

/** Nyalakan / matikan / ubah jam pengingat satu tantangan. */
export async function saveRemind(id: string, r: Remind): Promise<ChallengeResult> {
  if (isDemoMode) return DEMO;
  const db = await createClient();
  const { data: c, error } = await db.from("challenges").select("tpl, kind").eq("id", id).in("status", ["active", "paused"]).maybeSingle();
  if (error) return notReady(error.message);
  if (!c) return { ok: false, error: "Tantangan tidak ditemukan." };
  const { remind } = await getChallengeLimits();
  const up = await db.from("challenges").update({ remind: cleanRemind(r, c as { tpl: string | null; kind: ChallengeKind }, remind) }).eq("id", id);
  if (up.error) return notReady(up.error.message);
  revalidatePath(`/tantangan/${id}`);
  return { ok: true };
}

/**
 * Lokasi untuk waktu sholat: titik dari HP atau pilihan kabupaten/kota. Dibulatkan 2 angka (sekitar 1 km), hanya untuk
 * menghitung jam, tidak dikirim ke layanan lain dan tidak terlihat anggota lain.
 */
export async function savePlace(i: { regency: string } | { lat: number; lng: number; tz: number }): Promise<ChallengeResult> {
  if (isDemoMode) return DEMO;
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  let row: { lat: number; lng: number; tz: number; label: string } | null = null;
  if ("regency" in i) row = posOfRegency(String(i.regency));
  else {
    const [lat, lng, tz] = [Number(i.lat), Number(i.lng), Math.round(Number(i.tz))];
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && tz >= -720 && tz <= 840) {
      const near = nearestRegency(lat, lng);
      row = { lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100, tz, label: near ? `Lokasi HP, sekitar ${near}` : "Lokasi HP" };
    }
  }
  if (!row) return { ok: false, error: "Lokasi belum terbaca. Pilih kota saja, ya." };
  const db = await createClient();
  const { error } = await db.from("reminder_places").upsert({ user_id: user.id, ...row, updated_at: new Date().toISOString() });
  if (error) return /does not exist|schema cache/i.test(error.message) ? { ok: false, error: "Pengingat aktif setelah admin menjalankan SQL 117." } : FAIL;
  refreshPages();
  return { ok: true };
}
