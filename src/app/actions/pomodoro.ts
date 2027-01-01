"use server";

import { isDemoMode } from "@/lib/supabase/config";
import { pomodoroAllowed } from "@/lib/pomodoro-server";
import { createClient } from "@/lib/supabase/server";

export type CycleInput = { id: string; taskId: string | null; planId?: string | null; label: string; preset: number; startedAt: number; endedAt: number };

/** Simpan satu siklus fokus (SQL 180). ok = false: coba lagi nanti. */
export async function saveCycle(c: CycleInput): Promise<{ ok: boolean; error?: string }> {
  if (isDemoMode) return { ok: true };
  const supabase = await createClient();
  const { error } = await supabase.rpc("pomo_save", {
    p_id: c.id,
    p_task: c.taskId,
    p_plan: c.planId ?? null,
    p_label: c.label,
    p_preset: c.preset,
    p_started: new Date(c.startedAt).toISOString(),
    p_ended: new Date(c.endedAt).toISOString(),
  });
  return error ? { ok: false, error: error.code === "PGRST202" ? "Catatan pomodoro aktif setelah SQL 180 dijalankan." : "Siklus belum tersimpan." } : { ok: true };
}

/** Boleh 50/10 dan semua musik (untuk tombol yang dipasang di halaman lain). */
export async function canUsePlusFocus(taskId: string | null): Promise<boolean> {
  return pomodoroAllowed(taskId);
}

/** Timer kerja tugas ini / shift saya masih berjalan? Dipakai pemutar supaya ikut berhenti. null = tidak terbaca. */
export async function stillWorking(taskId: string | null, shift: boolean): Promise<boolean | null> {
  if (isDemoMode) return true;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  if (taskId) {
    const { data, error } = await supabase.from("ws_time_logs").select("id").eq("user_id", auth.user.id).eq("task_id", taskId).is("ended_at", null).limit(1);
    return error ? null : !!data.length;
  }
  if (shift) {
    const { data, error } = await supabase.from("shop_shifts").select("id").eq("user_id", auth.user.id).is("ended_at", null).limit(1);
    return error ? null : !!data.length;
  }
  return true;
}
