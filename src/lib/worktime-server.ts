import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import type { TimeLog } from "./worktime";

/**
 * Timer kerja (SQL 076). Semua dibaca dengan sesi pengguna: anggota hanya melihat sesinya sendiri
 * dan sesi di tugas yang ia kerjakan; pemilik & Pengelola melihat semua di aktivitasnya.
 * null = SQL 076 belum dijalankan.
 */
export async function getTaskLogs(taskId: string): Promise<TimeLog[] | null> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("ws_time_logs").select("*").eq("task_id", taskId).order("started_at").limit(500);
  return error ? null : ((data ?? []) as TimeLog[]);
}

/** Sesi kerja di satu aktivitas, mulai dari tanggal WIB `from` sampai `to` (termasuk). */
export async function getWsLogs(wsId: string, from: string, to: string): Promise<TimeLog[] | null> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const start = new Date(`${from}T00:00:00+07:00`).toISOString();
  const end = new Date(Date.parse(`${to}T00:00:00+07:00`) + 86_400_000).toISOString();
  const { data, error } = await supabase.from("ws_time_logs").select("*").eq("workspace_id", wsId).gte("started_at", start).lt("started_at", end).order("started_at").limit(5000);
  return error ? null : ((data ?? []) as TimeLog[]);
}

export type RunningTimer = TimeLog & { title: string; ws_name: string };

/** Timer saya yang sedang berjalan (paling banyak satu). */
export const getMyRunning = cache(async (): Promise<RunningTimer | null> => {
  if (isDemoMode) return null;
  const { user } = await getMe();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("ws_time_logs").select("*, ws_tasks(title), workspaces(name)").eq("user_id", user.id).is("ended_at", null).maybeSingle();
  if (error || !data) return null;
  const r = data as TimeLog & { ws_tasks: { title: string } | null; workspaces: { name: string } | null };
  return { ...r, title: r.ws_tasks?.title ?? "Tugas", ws_name: r.workspaces?.name ?? "" };
});
