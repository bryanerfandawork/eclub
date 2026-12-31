import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { todayJakarta } from "./format";
import { scopeCats } from "./finance";
import { getCustomCats, getPockets, pocketTxs } from "./finance-server";
import { EMPTY_PROFILE, sourcesFilled, type IncomeKind, type IncomeProfile } from "./income";
import { getIncomeProfile } from "./income-server";
import { buildNotes, fullMonths, toSources, type IncomeBasis, type NoteMonth } from "./income-notes";

const KINDS: IncomeKind[] = ["active", "massive", "passive"];

export function lastMonths(n: number): string[] {
  const now = todayJakarta().slice(0, 7);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(`${now}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - (n - 1 - i));
    return d.toISOString().slice(0, 7);
  });
}

/** Pilihan member (SQL 162). ready = false sebelum SQL dijalankan: jenis bawaan dipakai dan belum bisa diubah. */
export const getNotePrefs = cache(async (): Promise<{ kinds: Record<string, IncomeKind>; fromNotes: boolean; ready: boolean }> => {
  if (isDemoMode) return { kinds: {}, fromNotes: true, ready: false };
  const supabase = await createClient();
  const { data, error } = await supabase.from("income_profiles").select("kinds, from_notes").maybeSingle();
  if (error) return { kinds: {}, fromNotes: true, ready: false };
  const raw = (data?.kinds ?? {}) as Record<string, unknown>;
  const kinds = Object.fromEntries(Object.entries(raw).filter(([, v]) => KINDS.includes(v as IncomeKind))) as Record<string, IncomeKind>;
  return { kinds, fromNotes: data?.from_notes !== false, ready: true };
});

/** Kantong Pribadi sendiri. */
export const personalIds = cache(async (): Promise<string[]> => (await getPockets()).filter((p) => !p.book_id && p.own !== false && p.wallet === "personal").map((p) => p.id));

/** Catatan Pribadi 6 bulan terakhir, per bulan dan per sumber. */
export const getNoteMonths = cache(async (): Promise<{ months: NoteMonth[]; full: NoteMonth[] }> => {
  if (isDemoMode) return { months: [], full: [] };
  const months = lastMonths(6);
  const [ids, custom] = await Promise.all([personalIds(), getCustomCats()]);
  const txs = await pocketTxs(ids, `${months[0]}-01`);
  const list = buildNotes(txs, new Set(ids), months, scopeCats(custom, null));
  // pocketTxs mengurutkan dari yang terbaru.
  return { months: list, full: fullMonths(list, months[months.length - 1], txs.at(-1)?.tx_date ?? null) };
});

export type IncomeNow = IncomeProfile & { basis: IncomeBasis; /** Berapa bulan yang dirata-rata. */ used: number };

/**
 * Satu-satunya angka penghasilan & pengeluaran untuk semua fitur (Tagihan, Target, Rekap, asisten AI).
 * Urutan: catatan yang lengkap, lalu taksiran yang diketik, lalu bulan berjalan.
 */
export const getIncomeNow = cache(async (): Promise<IncomeNow | null> => {
  const [saved, prefs, notes] = await Promise.all([getIncomeProfile(), getNotePrefs(), getNoteMonths().catch(() => ({ months: [] as NoteMonth[], full: [] as NoteMonth[] }))]);
  const base = saved ?? { ...EMPTY_PROFILE };
  if (prefs.fromNotes && notes.full.length) return { ...base, ...toSources(notes.full, prefs.kinds), basis: "notes", used: notes.full.length };
  if (saved && sourcesFilled(saved.sources) && saved.expenses.some((e) => e.amount > 0)) return { ...saved, basis: "estimate", used: 0 };
  const now = notes.months.at(-1);
  if (prefs.fromNotes && now && now.income > 0) return { ...base, ...toSources([now], prefs.kinds), basis: "running", used: 1 };
  return saved ? { ...saved, basis: "estimate", used: 0 } : null;
});
