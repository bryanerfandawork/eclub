import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { getAccount, isAdmin } from "./plans";
import { getTeamState } from "./team";

/**
 * Tampilan Sederhana (Ridha, 11 Des 2026): akun Gratis melihat menu & kartu dasar saja.
 * Plus, Pro AI, Trial Plus (plan "plus"), dan admin melihat tampilan lengkap.
 * Member undangan yang belum menulis mimpi memakai tampilan "simple" sendiri (lihat getTeamState).
 */
export const isLite = cache(async (): Promise<boolean> => {
  if (isDemoMode) return false;
  const [acc, team] = await Promise.all([getAccount(), getTeamState()]);
  return acc.plan === "free" && !isAdmin(acc.role) && !team.simple;
});
