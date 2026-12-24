import "server-only";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";
import { todayJakarta } from "@/lib/format";
import { isFlow } from "@/lib/finance";

export type DailyTarget = {
  dream_id: string | null;
  dream_title: string | null;
  product: string;
  units: number;
  price: number;
  per_day: number;
  workspace_id: string | null;
  repeat_id: string | null;
};

export type TargetToday = { t: DailyTarget; omzet: number; goal: number; pct: number; sold: number };

const COLS = "dream_id, dream_title, product, units, price, per_day, workspace_id, repeat_id";

/** Target jualan aktif (SQL 084). null = belum ada / SQL belum dijalankan. */
export async function getDailyTarget(): Promise<DailyTarget | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("daily_targets").select(COLS).maybeSingle();
  if (error || !data) return null;
  return data as DailyTarget;
}

/**
 * Progres target hari ini untuk kartu di Hari ini.
 * Omzet = uang masuk usaha hari ini (Kasir & Catat), tanpa modal / saldo awal.
 */
export async function getTargetToday(): Promise<TargetToday | null> {
  if (isDemoMode) return null;
  const me = await getMe();
  if (!me.user) return null;
  const supabase = await createClient();
  const [t, tx] = await Promise.all([
    supabase.from("daily_targets").select(COLS).maybeSingle(),
    supabase.from("fin_transactions").select("amount, category").eq("wallet", "business").eq("kind", "in").eq("tx_date", todayJakarta()),
  ]);
  if (t.error || !t.data) return null;
  const target = t.data as DailyTarget;
  const omzet = ((tx.data ?? []) as { amount: number; category: string }[]).filter((r) => r.category !== "saldo_awal" && isFlow(r.category)).reduce((s, r) => s + Number(r.amount), 0);
  const goal = target.units * target.price;
  const pct = goal > 0 ? Math.min(100, Math.round((omzet / goal) * 100)) : 0;
  const sold = target.price > 0 ? Math.floor(omzet / target.price) : 0;
  return { t: target, omzet, goal, pct, sold };
}

/** Aktivitas yang bisa jadi tempat tugas target (milik sendiri, berjalan). */
export async function getTargetPlaces(): Promise<{ id: string; name: string; solo: boolean }[]> {
  if (isDemoMode) return [];
  const me = await getMe();
  if (!me.user) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("workspaces").select("id, name, solo").eq("owner_id", me.user.id).eq("archived", false).order("created_at", { ascending: false }).limit(30);
  return (data ?? []) as { id: string; name: string; solo: boolean }[];
}
