import "server-only";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import type { Pomodoro } from "./pomodoro";

const COLS = "id, user_id, task_id, workspace_id, shift_id, plan_id, label, preset, started_at, ended_at, seconds, complete";

/** Siklus pomodoro sesuai hak baca pengguna. null = SQL 180 belum dijalankan. */
export async function getPomodoros(o: { taskId?: string; shiftIds?: string[]; userId?: string; wsId?: string; from?: string; to?: string; limit?: number }): Promise<Pomodoro[] | null> {
  if (isDemoMode) return [];
  if (o.shiftIds && !o.shiftIds.length) return [];
  const supabase = await createClient();
  let q = supabase.from("pomodoros").select(COLS).order("started_at").limit(o.limit ?? 1000);
  if (o.taskId) q = q.eq("task_id", o.taskId);
  if (o.shiftIds) q = q.in("shift_id", o.shiftIds);
  if (o.userId) q = q.eq("user_id", o.userId);
  if (o.wsId) q = q.eq("workspace_id", o.wsId);
  if (o.from) q = q.gte("started_at", new Date(`${o.from}T00:00:00+07:00`).toISOString());
  if (o.to) q = q.lt("started_at", new Date(Date.parse(`${o.to}T00:00:00+07:00`) + 86_400_000).toISOString());
  const { data, error } = await q;
  return error ? null : ((data ?? []) as Pomodoro[]);
}

export async function pomodoroAllowed(taskId: string | null = null): Promise<boolean> {
  if (isDemoMode) return true;
  const supabase = await createClient();
  const { data } = await supabase.rpc("pomo_allow", { p_task: taskId });
  return data === true;
}
