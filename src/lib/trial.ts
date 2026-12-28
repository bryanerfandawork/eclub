import "server-only";
import { getMe } from "./me";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getAccount, getSettings, isAdmin } from "./plans";

export type Trial =
  | { state: "off" } // trial dimatikan / SQL 041 & 148 belum dijalankan / staf / sudah pernah Plus
  | { state: "locked"; days: number; setup: boolean; ageNeed: number; ageNow: number; activeNeed: number; activeNow: number }
  | { state: "eligible"; days: number }
  | { state: "active"; endsAt: string; daysLeft: number }
  | { state: "used"; endsAt: string };

/** Pengaturan trial dari Admin > Paket. */
export function trialConfig(s: Record<string, unknown>) {
  const n = (v: unknown, d: number) => (Number.isFinite(Number(v)) && v !== "" && v != null ? Number(v) : d);
  return {
    enabled: s.trial_enabled !== false && s.trial_enabled !== "false",
    days: Math.min(60, Math.max(1, n(s.trial_days, 7))),
    minAge: Math.max(0, n(s.trial_min_age, 7)),
    minActive: Math.max(0, n(s.trial_min_active, 7)),
  };
}

/** Status Trial Plus untuk member yang sedang login. */
export const getTrial = cache(async (): Promise<Trial> => {
  if (isDemoMode) return { state: "eligible", days: 7 };
  const [account, settings] = await Promise.all([getAccount(), getSettings()]);
  if (isAdmin(account.role) || account.role === "mentor") return { state: "off" };
  const supabase = await createClient();
  const { user, row, ext } = await getMe();
  if (!user) return { state: "off" };
  const { data, error } = row && ext ? { data: { plan: row.plan, plan_expires_at: row.plan_expires_at, trial_ends_at: ext.trial_ends_at }, error: null } : await supabase.from("profiles").select("plan, plan_expires_at, trial_ends_at").eq("id", user.id).maybeSingle();
  if (error || !data) return { state: "off" }; // SQL 041 belum dijalankan
  const now = Date.now();
  if (data.trial_ends_at) {
    const end = new Date(data.trial_ends_at).getTime();
    // Trial aktif hanya bila masa Plus-nya memang masih dari trial (bukan sudah dibeli/diperpanjang).
    if (account.plan === "plus" && end > now && data.plan_expires_at === data.trial_ends_at) {
      return { state: "active", endsAt: data.trial_ends_at, daysLeft: Math.max(1, Math.ceil((end - now) / 864e5)) };
    }
    if (account.plan === "plus") return { state: "off" };
    return { state: "used", endsAt: data.trial_ends_at };
  }
  const cfg = trialConfig(settings);
  if (!cfg.enabled || data.plan === "plus" || account.plan === "plus") return { state: "off" };
  // Syarat dihitung di database (SQL 148), sama dengan yang dicek saat tombol ditekan.
  const { data: check, error: checkError } = await supabase.rpc("trial_check");
  if (checkError || !check) return { state: "off" };
  const c = check as { setup: boolean; active: number; active_need: number; age: number; age_need: number };
  if (c.setup && c.active >= c.active_need && c.age >= c.age_need) {
    // Pernah membeli Plus? Trial hanya untuk yang belum pernah.
    const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "paid").like("product", "plus%");
    return count ? { state: "off" } : { state: "eligible", days: cfg.days };
  }
  return { state: "locked", days: cfg.days, setup: c.setup, ageNeed: c.age_need, ageNow: c.age, activeNeed: c.active_need, activeNow: c.active };
});
