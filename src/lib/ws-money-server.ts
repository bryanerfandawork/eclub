import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";
import type { TaskMoney, WsMoney } from "@/lib/ws-money";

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
  const { data } = await supabase.from("ws_task_fin").select("id, kind, amount, note, pocket_name, created_by, created_at").eq("task_id", task).order("created_at");
  return ((data ?? []) as TaskMoney[]).map((r) => ({ ...r, amount: Number(r.amount) }));
}
