"use server";
import { aiConfigured } from "@/lib/ai";
import { subDate } from "@/lib/sub";
import { getSub } from "@/lib/sub-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { stepRank, type TierMoment, type TierStep } from "@/lib/tier-theme";

/**
 * Pop-up selamat naik paket. Tingkat terakhir yang sudah dirayakan disimpan di data akun login
 * (user_metadata.tier_seen), jadi hanya muncul sekali walau dibuka di beberapa HP. Tanpa SQL.
 * Hanya untuk tampilan: hak akses tetap dari tabel profiles.
 */
async function load() {
  const supabase = await createClient();
  const [sub, { data }] = await Promise.all([getSub(), supabase.auth.getUser()]);
  const step: TierStep = sub.trial ? "trial" : sub.tier;
  return { supabase, sub, step, user: data.user };
}

/** Naik tingkat yang belum dirayakan. Turun tingkat dicatat diam-diam supaya naik lagi nanti tetap dirayakan. */
export async function nextTierMoment(): Promise<{ ok: boolean; moment: TierMoment | null }> {
  if (isDemoMode) return { ok: true, moment: null };
  const { supabase, sub, step, user } = await load();
  if (!user) return { ok: false, moment: null };
  const seen = user.user_metadata?.tier_seen as TierStep | undefined;
  if (step === "free" || stepRank(step) <= stepRank(seen)) {
    if ((seen ?? "free") !== step) {
      const { error } = await supabase.auth.updateUser({ data: { tier_seen: step } });
      if (error) return { ok: false, moment: null };
    }
    return { ok: true, moment: null };
  }
  return { ok: true, moment: { step, from: seen ?? "free", until: sub.endsAt ? subDate(sub.endsAt) : null, ai: aiConfigured() } };
}

export async function markTierSeen(): Promise<boolean> {
  if (isDemoMode) return true;
  const { supabase, step, user } = await load();
  if (!user) return false;
  const { error } = await supabase.auth.updateUser({ data: { tier_seen: step } });
  return !error;
}
