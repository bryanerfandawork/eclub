import "server-only";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import type { OrderTaskRow, TaskOrder } from "./order-task";

let ready = false;

/** SQL 144 sudah dijalankan? Tamu ditolak membaca tabelnya (42501), itu tetap berarti sudah ada. */
export async function orderTasksReady(): Promise<boolean> {
  if (isDemoMode) return false;
  if (ready) return true;
  const supabase = await createClient();
  const { error } = await supabase.from("shop_order_tasks").select("id").limit(1);
  ready = !error || error.code === "42501";
  return ready;
}

/** Tugas dari satu pesanan. null = SQL 144 belum dijalankan. */
export async function getOrderTasks(orderId: string): Promise<OrderTaskRow[] | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_order_task_list", { p_order: orderId });
  return error ? null : ((data ?? []) as OrderTaskRow[]);
}

/** Pesanan di balik satu tugas. */
export async function getTaskOrders(taskId: string): Promise<TaskOrder[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_task_orders", { p_task: taskId });
  return error ? [] : ((data ?? []) as TaskOrder[]);
}

/** Jumlah tugas per pesanan untuk daftar Pesanan. null = SQL 159 belum dijalankan. */
export async function getOrderTaskCounts(shopId: string): Promise<Map<string, { n: number; done: number }> | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_order_task_counts", { p_shop: shopId });
  return error ? null : new Map(((data ?? []) as { order_id: string; n: number; done: number }[]).map((r) => [r.order_id, { n: r.n, done: r.done }]));
}
