import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getAssessmentResults, getDreams, getProfile, getProgressStats } from "./data";
import { getJalur } from "./jalur/server";
import { getDiscResult } from "./disc/server";
import { getIncomeProfile } from "./income-server";
import { sourcesFilled } from "./income";
import { isEmergency } from "./types";
import { PLACEMENT_KEY } from "./placement";
import { getLimit } from "./plans";

export const REVIEW_KEY = "weekly_review";
export const REKAP_KEY = "rekap_ack";
export const RITME_KEY = "ritme_ack";
/** Penanda permanen: setup awal (3 langkah) pernah selesai (penunjuk langkah & tombol Lanjut tidak muncul lagi). */
export const SETUP_KEY = "setup_done";
import { todayJakarta } from "./format";
import { LATER, STEPS, type LaterGroup, type Step, type StepItem } from "./steps";
import { START_KEY, stepItemOf } from "./start-choice";

export type JourneyItem = StepItem & { done: boolean };
export type JourneyStep = Omit<Step, "items"> & { items: JourneyItem[]; done: number; total: number; complete: boolean };
export type LaterJourneyGroup = Omit<LaterGroup, "items"> & { items: JourneyItem[] };
export type Journey = {
  steps: JourneyStep[];
  next: (JourneyItem & { step: number }) | null;
  current: number;
  pct: number;
  setupDone: boolean;
  /** "Lengkapi kapan saja": isian yang tidak menahan setup. */
  later: LaterJourneyGroup[];
  /** Saran isian berikutnya dari daftar later (satu saja, supaya tidak terasa dicecar). */
  laterNext: JourneyItem | null;
  laterDone: number;
  laterTotal: number;
};

/** Status setiap isian perjalanan (dipakai Home, halaman Perjalanan, dan tombol Lanjut). */
/** Hitungan baris untuk status perjalanan (dimulai bersamaan dengan pengambilan data lain). */
async function countRows() {
  const supabase = await createClient();
  return Promise.all([
      supabase.from("fin_transactions").select("id", { count: "exact", head: true }).gte("tx_date", todayJakarta(-30)),
      supabase.from("habits").select("id", { count: "exact", head: true }).eq("archived", false),
      supabase.from("gratitude_entries").select("id", { count: "exact", head: true }).gte("entry_date", todayJakarta(-6)),
      // SQL 074: "Pekerjaan" kini = Aktivitas (sendiri atau tim) yang saya ikuti.
      supabase.from("workspaces").select("id", { count: "exact", head: true }).eq("archived", false),
      supabase.from("fin_products").select("id", { count: "exact", head: true }),
      // Target Jualan: tombol "Jadikan aksi harian" membuat rencana "Jual ..."; atau produk HPP tersimpan.
      supabase.from("daily_actions").select("id", { count: "exact", head: true }).ilike("title", "Jual %"),
      // Langkah 1 sesuai pilihan "Mau mulai dari mana?": usaha (Bisnisku atau buku usaha) & tantangan.
      supabase.from("shops").select("id", { count: "exact", head: true }),
      supabase.from("fin_books").select("id", { count: "exact", head: true }).eq("kind", "business"),
      supabase.from("challenges").select("id", { count: "exact", head: true }),
      supabase.from("daily_targets").select("user_id", { count: "exact", head: true }),
      // Peta Income terisi dari uang masuk pribadi yang dicatat.
      supabase.from("fin_transactions").select("id", { count: "exact", head: true }).eq("wallet", "personal").eq("kind", "in").neq("category", "saldo_awal").gte("tx_date", todayJakarta(-60)),
  ]);
}

async function getDoneMapRaw(): Promise<Record<string, boolean>> {
  const counts = isDemoMode ? null : countRows();
  const [profile, dreams, stats, disc, ew, placed, income, review, rekapAck, ritmeAck, discLimit, choice, jalur, jalurLimit, ewLimit] = await Promise.all([
    getProfile(),
    getDreams(),
    getProgressStats(),
    getDiscResult(),
    getAssessmentResults("8-wheel-entrepreneur", 1),
    getAssessmentResults(PLACEMENT_KEY, 1),
    getIncomeProfile().catch(() => null),
    getAssessmentResults(REVIEW_KEY, 1),
    getAssessmentResults(REKAP_KEY, 1),
    getAssessmentResults(RITME_KEY, 1),
    getLimit("disc_test"),
    getStartChoice(),
    getJalur(),
    getLimit("jalur_test"),
    getLimit("assessment_attempts"),
  ]);
  let finance = false;
  let habit = false;
  let work = false;
  let syukur = false;
  let target = false;
  let biz = false;
  let challenge = false;
  let noteIncome = false;
  if (isDemoMode) {
    finance = true;
    habit = true;
    work = true;
    target = true;
  } else {
    const [f, h, g, w, tp, td, sh, bb, ch, dt, ni] = await counts!;
    noteIncome = (ni.count ?? 0) > 0;
    biz = (sh.count ?? 0) > 0 || (bb.count ?? 0) > 0;
    challenge = (ch.count ?? 0) > 0;
    target = (dt.count ?? 0) > 0 || (tp.count ?? 0) > 0 || (td.count ?? 0) > 0;
    finance = (f.count ?? 0) > 0;
    habit = (h.count ?? 0) > 0;
    // Sebelum SQL 021 dijalankan tabel works belum ada: cukup kebiasaan saja.
    work = w.error ? habit : (w.count ?? 0) > 0;
    syukur = (g.count ?? 0) > 0;
  }
  const chips = income ? income.interests.length + income.hobbies.length + income.talents.length + income.passions.length : 0;
  const sw = income?.swot;
  const as = income?.assets;
  const done: Record<string, boolean> = {
    dream: dreams.some((d) => !isEmergency(d)),
    dream_num: dreams.some((d) => !isEmergency(d) && d.target_amount && d.target_date),
    life: !!profile.success_definition,
    placement: !!(placed[0]?.scores as unknown as { placement?: string } | undefined)?.placement,
    income: noteIncome || (!!income && !!(income.situation.role || income.sources.some((x) => x.role)) && sourcesFilled(income.sources) && income.expenses.some((e) => e.amount > 0)),
    finance,
    gaya: !!disc,
    jalur: !!jalur,
    // Selain Growth Stage, semua tes khusus Plus: bagi akun gratis jadi opsional, tidak menahan perjalanan.
    gaya_locked: !disc && discLimit === 0,
    jalur_locked: !jalur && jalurLimit === 0,
    wheel_locked: !ew.length && ewLimit === 0,
    minat: chips >= 3,
    swot: !!sw && sw.s.length > 0 && sw.w.length > 0 && sw.o.length + sw.t.length > 0,
    aset: !!as && [as.capital, as.social, as.human, as.physical].filter((x) => x.length).length >= 3,
    wheel: ew.length > 0,
    target: target || (!!income && income.plans.length > 0),
    rekap: isDemoMode || rekapAck.length > 0,
    review: !!review[0] && Date.now() - new Date(review[0].created_at).getTime() < 7 * 86_400_000,
    work,
    biz,
    challenge: challenge || habit,
    ritme: ritmeAck.length > 0,
    report: stats.last7.some((d) => d.done > 0),
    daily: stats.dailyTotal30 > 0,
    habit,
    streak: stats.last7.filter((d) => d.done > 0).length >= 3,
    syukur,
    progress: false,
    retest: !!ew[0] && Date.now() - new Date(ew[0].created_at).getTime() < 90 * 86_400_000,
  };
  // v0.29.0 sempat membuat langkah 1 mengikuti pilihan "Mau mulai dari mana?". Member yang terlanjur
  // menyelesaikan langkah 1 versi itu (mis. catat uang) tetap dianggap selesai, supaya kemajuannya tidak hilang.
  const legacy = choice && choice !== "mimpi" && choice !== "lewati" ? stepItemOf(choice) : null;
  if (legacy && done[legacy]) done.dream = true;
  return done;
}

/** Jawaban "Mau mulai dari mana?" (null = belum pernah ditanya). */
export const getStartChoice = cache(async (): Promise<string | null> => {
  if (isDemoMode) return "lewati";
  const rows = await getAssessmentResults(START_KEY, 1);
  return ((rows[0]?.scores as unknown as { choice?: string } | undefined)?.choice as string | undefined) ?? null;
});

/** Setup awal sudah pernah selesai? Satu permintaan saja, tanpa menghitung semua langkah (getJourney = 20-an permintaan). */
export const isSetupDone = cache(async (): Promise<boolean> => (isDemoMode ? false : (await getAssessmentResults(SETUP_KEY, 1)).length > 0));

async function getJourneyRaw(): Promise<Journey> {
  return journeyFrom(await getDoneMap());
}

/** Perjalanan dari status yang sudah dibaca. Untuk route handler: cache() tidak berlaku di sana, jadi statusnya jangan dibaca dua kali. */
export async function journeyFrom(done: Record<string, boolean>): Promise<Journey> {
  const steps: JourneyStep[] = STEPS.map((s) => {
    const items = s.items.filter((i) => !done[`${i.key}_off`]).map((i) => ({ ...i, done: !!done[i.key], optional: i.optional || !!done[`${i.key}_locked`], locked: !!done[`${i.key}_locked`] }));
    const req = items.filter((i) => !i.optional);
    const d = req.filter((i) => i.done).length;
    return { ...s, items, done: d, total: req.length, complete: req.length > 0 && d === req.length };
  });
  let next: Journey["next"] = null;
  for (const s of steps) {
    const i = s.items.find((x) => !x.optional && !x.done);
    if (i) {
      next = { ...i, step: s.no };
      break;
    }
  }
  const req = steps.flatMap((s) => s.items.filter((i) => !i.optional));
  const pct = Math.round((req.filter((i) => i.done).length / req.length) * 100);
  const firstOpen = steps.find((s) => !s.complete);
  // Sekali selesai, tetap selesai: beberapa isian berbasis waktu (mis. catatan keuangan 30 hari terakhir) bisa
  // "kedaluwarsa", tapi panduan setup awal tidak boleh muncul lagi. Disimpan sebagai baris assessment_results.
  let setupDone = !firstOpen;
  if (!isDemoMode) {
    if (await isSetupDone()) setupDone = true;
    else if (setupDone) {
      const supabase = await createClient();
      await supabase.from("assessment_results").insert({ assessment_key: SETUP_KEY, answers: {}, scores: {} });
    }
  }
  const inSetup = new Set(steps.flatMap((st) => st.items.map((i) => i.key)));
  const later = LATER.map((g) => ({ ...g, items: g.items.filter((i) => !inSetup.has(i.key)).map((i) => ({ ...i, done: !!done[i.key], locked: !!done[`${i.key}_locked`] })) }));
  const laterAll = later.flatMap((g) => g.items);
  const laterNext = laterAll.find((i) => !i.done && !i.locked) ?? null;
  return { steps, next, current: firstOpen ? firstOpen.no : STEPS.length, pct, setupDone, later, laterNext, laterDone: laterAll.filter((i) => i.done).length, laterTotal: laterAll.length };
}

// Satu kali per permintaan (halaman memanggilnya dari beberapa komponen).
export const getDoneMap = cache(getDoneMapRaw);
export const getJourney = cache(getJourneyRaw);
