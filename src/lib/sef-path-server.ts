import "server-only";
import { cache } from "react";
import { getAssessmentResults, getConsistency, getProfile } from "./data";
import { getIncomeProfile } from "./income-server";
import { getJalur } from "./jalur/server";
import { PLACEMENT_KEY, type Placement } from "./placement";
import { PATH, checksOf, nextOf, type Check, type SefFacts } from "./sef-path";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getTargetsNow } from "./target-server";

export const getPlacement = cache(async (): Promise<Placement | null> => {
  if (isDemoMode) return "acquisition";
  const p = ((await getAssessmentResults(PLACEMENT_KEY, 1))[0]?.scores as unknown as { placement?: Placement } | undefined)?.placement;
  return p && PATH.includes(p) ? p : null;
});

export type SefNow = { at: Placement; next: Placement | null; checks: Check[]; done: number; ready: boolean };

/** Tahap sekarang dan syarat naiknya. null = belum Growth Stage, atau SQL 179 belum dijalankan. */
export const getSefNow = cache(async (): Promise<SefNow | null> => {
  const at = await getPlacement();
  if (!at) return null;
  const facts = async () => {
    if (isDemoMode) return { data: { income_months: 2, months: 2, surplus: true, surplus_months: 1, giving: true, dream_why: true, achieved: false, emergency: false, dream_days: 6 }, error: null };
    return (await createClient()).rpc("sef_facts");
  };
  const [{ data, error }, profile, income, jalur, cons, targets] = await Promise.all([facts(), getProfile(), getIncomeProfile().catch(() => null), getJalur(), getConsistency(), getTargetsNow().catch(() => [])]);
  if (error || !data) return null;
  const src = (income?.sources ?? []).filter((s) => s.name && s.amount > 0);
  const f: SefFacts = {
    ...(data as Omit<SefFacts, "success" | "known" | "steady" | "target" | "sources" | "passive">),
    success: !!profile.success_definition,
    known: !!jalur || (income ? income.interests.length + income.hobbies.length + income.talents.length + income.passions.length : 0) >= 3,
    steady: cons.weeksConsistent > 0,
    target: targets.length > 0 || (income?.plans.length ?? 0) > 0,
    sources: src.length,
    passive: src.some((s) => s.kind === "passive"),
  };
  const checks = checksOf(at, f);
  const done = checks.filter((c) => c.done).length;
  return { at, next: nextOf(at), checks, done, ready: done === checks.length };
});
