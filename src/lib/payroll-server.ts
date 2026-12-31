import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import type { PayRun, PaySlip, PayStaff, PaySuggest } from "./payroll";

const n = <T,>(r: Record<string, unknown>, keys: string[]) => {
  const o: Record<string, unknown> = { ...r };
  for (const k of keys) if (o[k] !== null && o[k] !== undefined) o[k] = Number(o[k]);
  return o as T;
};
const toSlip = (r: Record<string, unknown>) => n<PaySlip>(r, ["gross", "deduct", "net"]);

/** Karyawan satu bisnis. null = SQL 099 belum dijalankan. */
export async function getStaff(shopId: string): Promise<PayStaff[] | null> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("payroll_staff").select("*").eq("shop_id", shopId).order("active", { ascending: false }).order("name");
  if (error) return null;
  const rows = (data ?? []).map((r) => n<PayStaff>(r, ["base", "allowance"]));
  const ids = rows.map((r) => r.user_id).filter((x): x is string => !!x);
  if (ids.length) {
    const { data: p } = await supabase.from("profiles").select("id, username").in("id", ids);
    for (const r of rows) r.username = (p ?? []).find((x) => x.id === r.user_id)?.username ?? null;
  }
  return rows;
}

export async function getRuns(shopId: string, limit = 24): Promise<PayRun[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("payroll_runs").select("*").eq("shop_id", shopId).order("period", { ascending: false }).limit(limit);
  return (data ?? []).map((r) => n<PayRun>(r, ["total"]));
}

export async function getRun(shopId: string, period: string): Promise<{ run: PayRun | null; slips: PaySlip[] }> {
  if (isDemoMode) return { run: null, slips: [] };
  const supabase = await createClient();
  const { data } = await supabase.from("payroll_runs").select("*").eq("shop_id", shopId).eq("period", period).maybeSingle();
  if (!data) return { run: null, slips: [] };
  const { data: s } = await supabase.from("payroll_slips").select("*").eq("run_id", data.id).order("name");
  return { run: n<PayRun>(data, ["total"]), slips: (s ?? []).map(toSlip) };
}

export async function getSuggest(shopId: string, period: string): Promise<PaySuggest[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("payroll_suggest", { p_shop: shopId, p_period: period });
  if (error) return [];
  return ((data ?? []) as Record<string, unknown>[]).map((r) => n<PaySuggest>(r, ["work_minutes", "tasks_done", "talangan", "shift_minutes", "shift_count", "shift_late"]));
}

/** Sisa kasbon per karyawan (SQL 132). Kosong bila belum ada atau SQL belum dijalankan. */
export async function getKasbon(shopId: string): Promise<Map<string, number>> {
  if (isDemoMode) return new Map();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("payroll_kasbon", { p_shop: shopId });
  return new Map(error ? [] : ((data ?? []) as { staff_id: string; left_amount: number }[]).map((r) => [r.staff_id, Number(r.left_amount)]));
}

/** Buku tempat uang bisnis ini dicatat, bila saya pemilik/pengelolanya. null = tidak ada atau SQL 132 belum dijalankan. */
export const getShopDebtBook = cache(async (shopId: string): Promise<string | null> => {
  if (isDemoMode) return "bk1";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_debt_book", { p_shop: shopId });
  return error ? null : ((data as string | null) ?? null);
});

/** Slip gaji milik saya (sebagai karyawan), hanya yang sudah dibayar (aturan database). */
export async function getMySlips(userId: string): Promise<(PaySlip & { shop_name: string; period: string })[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("payroll_slips").select("*, payroll_runs!inner(period, status)").eq("user_id", userId).eq("payroll_runs.status", "paid").order("created_at", { ascending: false }).limit(60);
  if (error) return [];
  const shopIds = [...new Set((data ?? []).map((r) => r.shop_id as string))];
  const { data: shops } = shopIds.length ? await supabase.rpc("payroll_shop_names", { p_ids: shopIds }) : { data: [] };
  return (data ?? []).map((r) => ({
    ...toSlip(r),
    period: String((r.payroll_runs as { period: string }).period),
    shop_name: String(((shops ?? []) as { id: string; name: string }[]).find((x) => x.id === r.shop_id)?.name ?? "Bisnis"),
  }));
}

/** Satu slip + nama bisnis (untuk PDF). RLS: pemilik/operator gaji atau karyawan pemilik slip. */
export async function getSlip(id: string): Promise<{ slip: PaySlip; period: string; shop: { name: string; logo_url: string | null; address: string | null }; paid_at: string | null } | null> {
  if (isDemoMode || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("payroll_slips").select("*, payroll_runs!inner(period, status, paid_at)").eq("id", id).maybeSingle();
  if (!data) return null;
  const { data: sh } = await supabase.rpc("payroll_shop_names", { p_ids: [data.shop_id] });
  const shop = ((sh ?? []) as { id: string; name: string; logo_url: string | null; address: string | null }[])[0];
  const run = data.payroll_runs as { period: string; paid_at: string | null };
  return { slip: toSlip(data), period: run.period, paid_at: run.paid_at, shop: { name: shop?.name ?? "Bisnis", logo_url: shop?.logo_url ?? null, address: shop?.address ?? null } };
}
