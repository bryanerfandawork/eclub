import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";
import { cache } from "react";
import { pushUsers } from "@/lib/team-notify";
import { ROUTE_PREFIX } from "@/lib/ws-money";
import type { BookRoute, PendingMoney, TaskMoney, WsMoney } from "@/lib/ws-money";

/** Tautan aktivitas ke buku (null kalau belum ada atau SQL 070 belum dijalankan). */
export async function getWsMoney(ws: string): Promise<WsMoney | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_fin_info", { p_ws: ws });
  if (error || !data) return null;
  return data as WsMoney;
}

/** Catatan uang dari satu tugas (yang boleh dilihat: pencatatnya, pemilik/Pengelola, pengelola buku). */
export async function getTaskMoney(task: string): Promise<TaskMoney[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const cols = "id, kind, amount, note, pocket_name, created_by, created_at";
  const read = (c: string) => supabase.from("ws_task_fin").select(c).eq("task_id", task).order("created_at");
  let { data, error } = await read(`${cols}, status, holder_id, reason, tx_id`);
  if (error) ({ data, error } = await read(cols)); // SQL 121 belum dijalankan
  return ((data ?? []) as unknown as TaskMoney[]).map((r) => ({ ...r, amount: Number(r.amount) }));
}

/** QRIS / rekening penerima di semua buku yang saya kelola. null = SQL 121 belum dijalankan. */
export const getBookRoutes = cache(async (): Promise<BookRoute[] | null> => {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fin_routes_list");
  return error ? null : ((data ?? []) as BookRoute[]);
});

/** Laporan uang masuk yang menunggu ACC: milik saya, dan di buku yang saya kelola. */
export const getPendingMoney = cache(async (): Promise<PendingMoney[]> => {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_fin_pending");
  if (error || !Array.isArray(data)) return [];
  return (data as PendingMoney[]).map((r) => ({ ...r, amount: Number(r.amount) }));
});

/** Simpan uang dari tugas: ke kantong usaha (langsung tercatat) atau lewat QRIS (menunggu ACC pemegangnya). */
export async function saveTaskMoney(
  supabase: Awaited<ReturnType<typeof createClient>>,
  p: { task: string; dir: "in" | "out"; amount: number; note: string; to: string; category: string },
): Promise<{ error?: { message?: string; code?: string }; pending: boolean }> {
  if (!p.to.startsWith(ROUTE_PREFIX)) {
    const { error } = await supabase.rpc("ws_task_fin_record", { p_task: p.task, p_kind: p.dir, p_amount: p.amount, p_note: p.note, p_pocket: p.to, p_category: p.category });
    return { error: error ?? undefined, pending: false };
  }
  if (p.dir !== "in") return { error: { code: "P0001", message: "QRIS hanya untuk uang masuk." }, pending: false };
  const { data, error } = await supabase.rpc("ws_task_fin_report", { p_task: p.task, p_route: p.to.slice(ROUTE_PREFIX.length), p_amount: p.amount, p_note: p.note, p_category: p.category });
  if (error) return { error, pending: false };
  const r = data as { status: string; to?: string; title?: string; body?: string };
  if (r.status === "pending" && r.to) pushUsers([r.to], r.title ?? "", r.body ?? "", "/keuangan#lapor-uang", "lapor-uang");
  return { pending: r.status === "pending" };
}
