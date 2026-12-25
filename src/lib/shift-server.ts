import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import type { MyShift, PayMethod, RosterRow, Shift, ShiftCash, ShiftPlan, ShiftStats } from "./shift";

/** Shift saya di semua bisnis yang saya ikuti. null = SQL 135 belum dijalankan. */
export const getMyShift = cache(async (): Promise<MyShift | null> => {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_shift");
  return error ? null : (data as MyShift);
});

/** Cara bayar bisnis. null = SQL 135 belum dijalankan (Kasir memakai cara lama). */
export async function getPayMethods(shopId: string, all = false): Promise<PayMethod[] | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  let q = supabase.from("shop_pay_methods").select("id, name, kind, pocket_id, info, active, sort").eq("shop_id", shopId).order("sort");
  if (!all) q = q.eq("active", true);
  const { data, error } = await q;
  return error ? null : ((data ?? []) as PayMethod[]);
}

export async function getShiftPlans(shopId: string): Promise<ShiftPlan[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_shift_plans").select("id, name, start_time, end_time, days, note, people:shop_shift_people(user_id, duty)").eq("shop_id", shopId).eq("active", true).order("start_time");
  return error ? null : ((data ?? []) as ShiftPlan[]);
}

export async function getRoster(shopId: string, from: string, to: string): Promise<RosterRow[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("shop_shift_roster", { p_shop: shopId, p_from: from, p_to: to });
  return (data ?? []) as RosterRow[];
}

const COLS = "id, shop_id, user_id, user_name, plan_id, plan_name, duty, work_date, plan_start, plan_end, started_at, ended_at, end_reason, late_min, opening_cash, expected_cash, counted_cash, settled_at, note, summary";
const toShift = (r: Record<string, unknown>) => ({ ...r, opening_cash: r.opening_cash == null ? null : Number(r.opening_cash), expected_cash: r.expected_cash == null ? null : Number(r.expected_cash), counted_cash: r.counted_cash == null ? null : Number(r.counted_cash) }) as Shift;

/** Riwayat shift. RLS: pemilik & peran Laporan melihat semua orang, yang lain hanya miliknya. */
export async function getShifts(o: { shopId?: string; userId?: string; from?: string; to?: string; limit?: number }): Promise<Shift[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  let q = supabase.from("shop_shifts").select(COLS).order("started_at", { ascending: false }).limit(o.limit ?? 60);
  if (o.shopId) q = q.eq("shop_id", o.shopId);
  if (o.userId) q = q.eq("user_id", o.userId);
  if (o.from) q = q.gte("work_date", o.from);
  if (o.to) q = q.lte("work_date", o.to);
  const { data } = await q;
  return (data ?? []).map(toShift);
}

export async function getShift(id: string): Promise<{ shift: Shift; stats: ShiftStats; cash: ShiftCash[] } | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("shop_shifts").select(COLS).eq("id", id).maybeSingle();
  if (!data) return null;
  const [cash, stats] = await Promise.all([
    supabase.from("shop_shift_cash").select("id, kind, amount, note, tx_id, created_at").eq("shift_id", id).order("created_at"),
    data.ended_at ? Promise.resolve({ data: data.summary }) : supabase.rpc("shift_stats", { p_shift: id }),
  ]);
  if (!stats.data) return null;
  return { shift: toShift(data), stats: stats.data as ShiftStats, cash: (cash.data ?? []).map((c) => ({ ...c, amount: Number(c.amount) })) as ShiftCash[] };
}

/** Pembayaran sebuah pesanan (untuk nota). */
export async function getOrderPays(orderId: string): Promise<{ name: string; kind: string; amount: number; stage: string; at: string; by: string | null }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("shop_payments").select("method_name, method_kind, amount, stage, created_at, by_name").eq("order_id", orderId).order("created_at");
  return (data ?? []).map((p) => ({ name: p.method_name, kind: p.method_kind, amount: Number(p.amount), stage: p.stage, at: p.created_at, by: p.by_name }));
}

/** Omzet per cara bayar & per kasir untuk Laporan. */
export async function getPayReport(shopId: string, from: string, to: string): Promise<{ methods: [string, number][]; staff: { name: string; count: number; total: number }[] } | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const a = `${from}T00:00:00+07:00`;
  const b = `${to}T23:59:59+07:00`;
  const [pays, orders] = await Promise.all([
    supabase.from("shop_payments").select("method_name, amount").eq("shop_id", shopId).gte("created_at", a).lte("created_at", b).limit(10000),
    supabase.from("shop_orders").select("cashier_name, total").eq("shop_id", shopId).eq("status", "done").not("cashier_name", "is", null).gte("done_at", a).lte("done_at", b).limit(10000),
  ]);
  if (pays.error || orders.error) return null;
  const m = new Map<string, number>();
  for (const p of pays.data ?? []) m.set(p.method_name, (m.get(p.method_name) ?? 0) + Number(p.amount));
  const s = new Map<string, { name: string; count: number; total: number }>();
  for (const o of orders.data ?? []) {
    const r = s.get(o.cashier_name) ?? { name: o.cashier_name as string, count: 0, total: 0 };
    r.count++;
    r.total += Number(o.total);
    s.set(o.cashier_name, r);
  }
  return { methods: [...m.entries()].sort((x, y) => y[1] - x[1]), staff: [...s.values()].sort((x, y) => y.total - x.total) };
}

export type WsShift = { shop_name: string; user_id: string; name: string; plan_name: string; duty: string | null; starts: string | null; ends: string | null; started_at: string | null; ended_at: string | null; late_min: number };
/** Yang bertugas hari ini di bisnis yang terhubung ke Aktivitas ini. */
export async function getWsShifts(ws: string): Promise<WsShift[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_shift_today", { p_ws: ws });
  return error ? [] : ((data ?? []) as WsShift[]);
}
