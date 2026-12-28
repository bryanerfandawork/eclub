import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";
import { cache } from "react";
import { pushUsers } from "@/lib/team-notify";
import { ROUTE_PREFIX } from "@/lib/ws-money";
import { getBooks } from "@/lib/finance-server";
import type { BookRoute, MoneyRow, PendingMoney, TaskMoney, WsMoney } from "@/lib/ws-money";

/** Tautan aktivitas ke buku (null kalau belum ada atau SQL 070 belum dijalankan). */
async function getWsMoneyRaw(ws: string): Promise<WsMoney | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_fin_info", { p_ws: ws });
  if (error || !data) return null;
  return data as WsMoney;
}
export const getWsMoney = cache(getWsMoneyRaw);

const REPORT_COLS = "id, kind, amount, note, pocket_name, created_by, created_at, status, holder_id, reason, tx_id, task_id, route_id, pocket_id, category, decided_by, tx_date, cancel_ask, cancel_reply";

/** Laporan uang satu aktivitas, terbaru di atas. Anggota hanya melihat laporannya sendiri (RLS). null = SQL 122 belum dijalankan. */
export async function getWsReports(ws: string, limit = 60): Promise<TaskMoney[] | null> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("ws_task_fin").select(REPORT_COLS).eq("workspace_id", ws).order("created_at", { ascending: false }).limit(limit);
  return error ? null : ((data ?? []) as unknown as TaskMoney[]).map((r) => ({ ...r, amount: Number(r.amount) }));
}

/** Laporan saya di aktivitas ini yang menunggu tindakan saya: perlu revisi, atau diminta dibatalkan. */
async function countMyMoneyTodoRaw(ws: string, uid: string): Promise<number> {
  if (isDemoMode) return 0;
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("ws_task_fin")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", ws)
    .eq("created_by", uid)
    .in("status", ["pending", "recorded", "rejected"])
    .or("status.eq.rejected,cancel_ask.not.is.null");
  return error ? 0 : (count ?? 0);
}
export const countMyMoneyTodo = cache(countMyMoneyTodoRaw);

/** "Uang dari tugas perlu di-ACC dulu" untuk aktivitas ini. null = SQL 122 belum dijalankan / belum terhubung. */
export async function getNeedAcc(ws: string): Promise<boolean | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("ws_fin_links").select("need_acc").eq("workspace_id", ws).maybeSingle();
  return error || !data ? null : !!data.need_acc;
}

/** Saya pemilik / pengelola buku ini? */
export async function managesBook(book?: string | null) {
  if (!book) return false;
  const b = (await getBooks()).find((x) => x.id === book);
  return b?.role === "owner" || b?.role === "manager";
}

/** Catatan uang dari satu tugas (yang boleh dilihat: pencatatnya, pemilik/Pengelola, pengelola buku). */
export async function getTaskMoney(task: string): Promise<TaskMoney[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const cols = "id, kind, amount, note, pocket_name, created_by, created_at";
  const read = (c: string) => supabase.from("ws_task_fin").select(c).eq("task_id", task).order("created_at");
  let { data, error } = await read(REPORT_COLS);
  if (error) ({ data, error } = await read(`${cols}, status, holder_id, reason, tx_id`)); // SQL 122 belum dijalankan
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

/** Yang sudah saya ACC 60 hari terakhir dan masih bisa dibatalkan (SQL 122). */
export async function getRecentMoney(): Promise<PendingMoney[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_fin_recent");
  if (error || !Array.isArray(data)) return [];
  return (data as PendingMoney[]).map((r) => ({ ...r, amount: Number(r.amount) }));
}

type Db = Awaited<ReturnType<typeof createClient>>;
type DbErr = { message?: string; code?: string };
export type MoneyPush = { user: string; title: string; body: string };
export const noRpc = (e: DbErr | null) => !!e && (e.code === "PGRST202" || e.code === "42883");

/** Kirim laporan uang (satu atau banyak item, dari tugas atau terpisah). Item yang menunggu ACC dikabarkan ke yang berhak. */
export async function reportMoney(supabase: Db, p: { ws: string; task: string | null; items: MoneyRow[]; date?: string | null }): Promise<{ error?: DbErr; pending: number }> {
  const { data, error } = await supabase.rpc("ws_fin_report", { p_ws: p.ws, p_task: p.task, p_items: p.items, p_date: p.date || null });
  if (!error) {
    const r = data as { pending: number; to: MoneyPush[] };
    pushMoney(r.to);
    return { pending: r.pending };
  }
  if (!noRpc(error) || !p.task) return { error, pending: 0 };
  // SQL 122 belum dijalankan: simpan satu per satu dengan cara lama.
  let pending = 0;
  for (const [i, r] of p.items.entries()) {
    const one = await saveTaskMoney(supabase, { ...r, task: p.task });
    if (one.error) return { error: i ? { code: "P0001", message: `${i} item sudah tersimpan, item ${i + 1} gagal. Cek kartu uang di bawah sebelum mengirim lagi.` } : one.error, pending };
    if (one.pending) pending++;
  }
  return { pending };
}

export function pushMoney(list: MoneyPush[] | null | undefined) {
  for (const x of list ?? []) pushUsers([x.user], x.title, x.body, "/keuangan#lapor-uang", "lapor-uang");
}

/** Cara lama sebelum SQL 122: satu item. Kantong usaha langsung tercatat, QRIS menunggu ACC. */
async function saveTaskMoney(
  supabase: Db,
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
