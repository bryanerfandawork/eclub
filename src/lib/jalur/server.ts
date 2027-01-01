import "server-only";
import { cache } from "react";
import { getAssessmentResults } from "../data";
import { isDemoMode } from "../supabase/config";
import { JALUR_KEY, PAIRS } from "./data";
import { scoreJalur, type JalurResult } from "./score";

export type JalurRow = { result: JalurResult; created_at: string };

/** Riwayat tes, terbaru dulu. */
export const getJalurHistory = cache(async (): Promise<JalurRow[]> => {
  if (isDemoMode) return [{ result: scoreJalur({ picks: PAIRS.map((p) => (p.a < p.b ? 0 : 1)), often: [2, 1, 3, 2, 4, 3, 5, 1] }), created_at: new Date().toISOString() }];
  const rows = await getAssessmentResults(JALUR_KEY, 20);
  return rows.map((r) => ({ result: r.scores as unknown as JalurResult, created_at: r.created_at })).filter((r) => r.result?.v === 1 && Array.isArray(r.result.rank));
});

export const getJalur = cache(async (): Promise<JalurRow | null> => (await getJalurHistory())[0] ?? null);

/** Jumlah tes 90 hari terakhir (batas paket jalur_test). */
export const recentJalur = (rows: JalurRow[]) => rows.filter((r) => Date.now() - new Date(r.created_at).getTime() < 90 * 86_400_000).length;
