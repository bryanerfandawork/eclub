import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { isPending } from "./checklist";
import type { TaskItem } from "./team";
import { notifyMember } from "./member-notify";
import { UNFINISHED, type UnfinishedKind, type UnfinishedMode, type UnfinishedQueueItem, type UnfinishedReport } from "./unfinished";

/** Boleh melapor "belum selesai" di aktivitas ini? */
export async function unfinishedMode(ws: { id: string; solo?: boolean | null }): Promise<UnfinishedMode> {
  if (isDemoMode || ws.solo) return "off";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_unfinished_ok", { p_ws: ws.id });
  return error ? "off" : data ? "on" : "locked";
}

/** Status per poin (SQL 125) bisa dipakai di aktivitas ini? Aktivitas sendiri juga bisa. */
export async function pointsMode(ws: { id: string }): Promise<UnfinishedMode> {
  if (isDemoMode) return "off";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_points_ok", { p_ws: ws.id });
  return error ? "off" : data ? "on" : "locked";
}

/** Jadwal rutin berikutnya setelah hari ini (SQL 125), untuk ditulis di pilihan "dilanjutkan". */
export async function nextRoutine(repeat: string | null | undefined, today: string): Promise<string | null> {
  if (isDemoMode || !repeat) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_repeat_next", { p_repeat: repeat, p_after: today });
  return error ? null : ((data as string | null) ?? null);
}

/** Dari daftar tugas ini, mana yang punya poin checklist belum beres? (untuk Hari ini) */
export async function tasksWithPoints(ids: string[]): Promise<Set<string>> {
  if (isDemoMode || !ids.length) return new Set();
  const supabase = await createClient();
  const { data } = await supabase.from("ws_task_items").select("*").in("task_id", ids).eq("done", false);
  return new Set(((data ?? []) as TaskItem[]).filter(isPending).map((i) => i.task_id));
}

/** Riwayat laporan satu tugas, terbaru di atas (hanya yang boleh saya lihat). */
export async function getTaskReports(task: string): Promise<UnfinishedReport[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("ws_task_reports").select("*").eq("task_id", task).order("created_at", { ascending: false }).limit(10);
  return error ? [] : ((data ?? []) as UnfinishedReport[]);
}

/** Untuk Hari ini: laporan saya terbaru per tugas + aktivitas mana saja yang bisa memakai laporan ini. */
export const getMyUnfinished = cache(async (): Promise<{ last: Map<string, UnfinishedReport>; ws: Set<string> }> => {
  const none = { last: new Map<string, UnfinishedReport>(), ws: new Set<string>() };
  if (isDemoMode) return none;
  const { user } = await getMe();
  if (!user) return none;
  const supabase = await createClient();
  const [{ data: ok, error }, { data: rows }] = await Promise.all([
    supabase.rpc("ws_unfinished_mine"),
    supabase
      .from("ws_task_reports")
      .select("*")
      .eq("user_id", user.id)
      .gte("created_at", new Date(Date.now() - 30 * 86_400_000).toISOString())
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  if (error) return none; // SQL 124 belum dijalankan
  const last = new Map<string, UnfinishedReport>();
  for (const r of (rows ?? []) as UnfinishedReport[]) if (!last.has(r.task_id)) last.set(r.task_id, r);
  return { last, ws: new Set((ok ?? []) as string[]) };
});

/** Atasan: laporan tim yang perlu diputuskan. */
export const getUnfinishedQueue = cache(async (): Promise<UnfinishedQueueItem[]> => {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_unfinished_queue");
  return error || !Array.isArray(data) ? [] : (data as UnfinishedQueueItem[]);
});

/**
 * Pengingat ke atasan (api/cron/daily): laporan yang belum diputuskan. Bertahap: hari ke-1 lonceng + HP,
 * hari ke-3 ditambah email, dan WhatsApp bagi yang mengizinkan. Setelah itu berhenti.
 */
export async function sendUnfinishedReminders(admin: SupabaseClient): Promise<number> {
  type Due = { report_id: string; user_id: string; age: number; title: string; ws_name: string; ws: string; task: string; kind: UnfinishedKind; member: boolean; wa: boolean };
  const { data, error } = await admin.rpc("ws_unfinished_remind");
  if (error) return 0; // SQL 124 belum dijalankan
  const list = (data ?? []) as Due[];
  let n = 0;
  for (let i = 0; i < list.length; i += 10) {
    const res = await Promise.all(
      list.slice(i, i + 10).map((d) =>
        notifyMember(admin, d.user_id, {
          key: "lapor_tugas",
          ref: `${d.report_id}:${d.age}`,
          title: `${UNFINISHED[d.kind].icon} Laporan tim menunggu keputusan Anda`,
          body: `${d.title} (${d.ws_name}): ${UNFINISHED[d.kind].label.toLowerCase()}. Buka, lalu pilih kelanjutannya.`,
          url: d.member ? `/tim/${d.ws}/tugas/${d.task}` : "/today#laporan-belum",
          cta: "Buka laporan",
          channels: ["bell", "push", ...(d.age >= 3 ? (["email"] as const) : []), ...(d.age >= 3 && d.wa ? (["wa"] as const) : [])],
        }).catch(() => false),
      ),
    );
    n += res.filter(Boolean).length;
  }
  return n;
}
