import "server-only";
import { pageAll } from "./page-all";
import { cache } from "react";
import { getMe } from "./me";
import { getMyShops } from "./shop-server";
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

/** Cara bayar bisnis. null = SQL 135 belum dijalankan. */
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
export async function getOrderPays(orderId: string): Promise<{ method: string | null; name: string; kind: string; amount: number; stage: string; at: string; by: string | null }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("shop_payments").select("method_id, method_name, method_kind, amount, stage, created_at, by_name").eq("order_id", orderId).order("created_at");
  return (data ?? []).map((p) => ({ method: p.method_id as string | null, name: p.method_name, kind: p.method_kind, amount: Number(p.amount), stage: p.stage, at: p.created_at, by: p.by_name }));
}

/** Omzet per cara bayar & per kasir untuk Laporan. */
export async function getPayReport(shopId: string, from: string, to: string): Promise<{ methods: [string, number][]; staff: { name: string; count: number; total: number }[] } | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const a = `${from}T00:00:00+07:00`;
  const b = `${to}T23:59:59+07:00`;
  const [pays, orders] = await Promise.all([
    pageAll<{ method_name: string; amount: number }>((x, y) => supabase.from("shop_payments").select("method_name, amount").eq("shop_id", shopId).gte("created_at", a).lte("created_at", b).order("id").range(x, y)),
    pageAll<{ cashier_name: string; total: number }>((x, y) => supabase.from("shop_orders").select("cashier_name, total").eq("shop_id", shopId).eq("status", "done").not("cashier_name", "is", null).gte("done_at", a).lte("done_at", b).order("id").range(x, y)),
  ]);
  if (pays.error || orders.error) return null;
  const m = new Map<string, number>();
  for (const p of pays.rows) m.set(p.method_name, (m.get(p.method_name) ?? 0) + Number(p.amount));
  const s = new Map<string, { name: string; count: number; total: number }>();
  for (const o of orders.rows) {
    const r = s.get(o.cashier_name) ?? { name: o.cashier_name as string, count: 0, total: 0 };
    r.count++;
    r.total += Number(o.total);
    s.set(o.cashier_name, r);
  }
  return { methods: [...m.entries()].sort((x, y) => y[1] - x[1]), staff: [...s.values()].sort((x, y) => y.total - x.total) };
}

export type WsShift = { shop_name: string; user_id: string; name: string; plan_name: string; duty: string | null; starts: string | null; ends: string | null; started_at: string | null; ended_at: string | null; late_min: number };
/** Yang bertugas hari ini di bisnis yang terhubung ke Aktivitas ini. */
async function getWsShiftsRaw(ws: string): Promise<WsShift[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_shift_today", { p_ws: ws });
  return error ? [] : ((data ?? []) as WsShift[]);
}
export const getWsShifts = cache(getWsShiftsRaw);

export type OrderSnap = { status?: string; items: { id?: string | null; name: string; price: number; qty: number }[]; extra?: number; total: number; pays: { name: string; amount: number }[]; name?: string; cashier?: string | null };
/** Permintaan ubah / batal transaksi, sekaligus jejak perubahan (SQL 136). */
export type OrderRequest = { id: string; shop_id: string; owner_id: string; order_id: string | null; code: string; kind: "edit" | "void"; reason: string; before: OrderSnap; after: OrderSnap | null; status: "pending" | "approved" | "rejected"; by_user: string | null; by_name: string | null; decided_name: string | null; reply: string | null; created_at: string; decided_at: string | null };
const REQ = "id, shop_id, owner_id, order_id, code, kind, reason, before, after, status, by_user, by_name, decided_name, reply, created_at, decided_at";

export async function getOrderRequests(o: { shopId?: string; orderId?: string; pending?: boolean }): Promise<OrderRequest[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  let q = supabase.from("shop_order_requests").select(REQ).order("created_at", { ascending: false }).limit(50);
  if (o.shopId) q = q.eq("shop_id", o.shopId);
  if (o.orderId) q = q.eq("order_id", o.orderId);
  if (o.pending) q = q.eq("status", "pending");
  const { data } = await q;
  return (data ?? []) as OrderRequest[];
}

/** Transaksi yang menunggu ACC saya, dari semua bisnis (untuk Hari ini). */
export async function getAccWaiting(): Promise<{ n: number; shop: string } | null> {
  if (isDemoMode) return null;
  const [{ user }, { list }] = await Promise.all([getMe(), getMyShops()]);
  const boss = list.filter((s) => s.mine || s.roles.includes("acc"));
  if (!user || !boss.length) return null;
  const mine = (await getOrderRequests({ pending: true })).filter((r) => r.by_user !== user.id && boss.some((s) => s.id === r.shop_id));
  return mine.length ? { n: mine.length, shop: mine[0].shop_id } : null;
}

/** Uang penjualan yang belum masuk Keuangan karena cara bayarnya belum dihubungkan. */
export async function getUnrecorded(shopId: string): Promise<{ n: number; amount: number } | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("shop_payments").select("amount, shop_orders!inner(status)").eq("shop_id", shopId).is("tx_id", null).eq("stage", "sale").eq("shop_orders.status", "done").limit(500);
  return data?.length ? { n: data.length, amount: data.reduce((t, p) => t + Number(p.amount), 0) } : null;
}

export type ShopActivity = { id: string; name: string; work_mode: "task" | "shift" | "none" };
/** Aktivitas milik saya yang terhubung ke bisnis ini, beserta cara jam kerjanya (SQL 137). */
export async function getShopActivities(shopId: string, main: string | null): Promise<ShopActivity[]> {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const { data: links } = await supabase.from("shop_links").select("ref_id").eq("shop_id", shopId).eq("kind", "activity");
  const ids = [...new Set([main, ...(links ?? []).map((l) => l.ref_id as string)].filter((x): x is string => !!x))];
  if (!ids.length) return [];
  const { data } = await supabase.from("workspaces").select("id, name, work_mode").in("id", ids).eq("owner_id", user.id).eq("archived", false).eq("solo", false).order("name");
  return (data ?? []) as ShopActivity[];
}
