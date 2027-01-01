"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getChallenges } from "@/lib/challenge-server";
import type { Tick } from "@/lib/feed-plan";
import { todayJakarta } from "@/lib/format";
import { tickAmalan } from "./amalanku";
import { logChallenge } from "./challenge";
import { toggleDaily } from "./growth";
import { toggleHabit } from "./habits";
import { setTaskStatus, toggleItem } from "./team";

export type TickResult = { ok: boolean; error?: string; /** Terkirim ke atasan, menunggu ACC. */ review?: boolean };
const GAGAL: TickResult = { ok: false, error: "Belum tersimpan. Coba lagi sebentar." };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const form = (v: Record<string, string>) => {
  const f = new FormData();
  for (const [k, x] of Object.entries(v)) f.set(k, x);
  return f;
};

/**
 * Centang satu baris dari Taman (Ridha, 1 Jan 2027). Hanya meneruskan ke aksi fitur aslinya, jadi aturan bukti, uang, timer, dan ACC tetap sama
 * dan centangnya langsung terlihat di Hari ini, Tantangan, Amalanku, dan Aktivitas. Tugas yang butuh isian: aksi aslinya membuka isian itu (redirect).
 */
export async function tickPlan(t: Tick["t"], id: string, on: boolean, more: { slots?: string[]; value?: number } = {}): Promise<TickResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo: centang belum bisa disimpan." };
  if (!UUID.test(id)) return GAGAL;
  const today = todayJakarta();
  const db = await createClient();
  const slots = (Array.isArray(more.slots) ? more.slots : []).map(String).slice(0, 30);

  if (t === "rencana") {
    await toggleDaily(form({ id, done: String(!on) }));
    const { data } = await db.from("daily_actions").select("done").eq("id", id).maybeSingle();
    return data && !!data.done === on ? { ok: true } : GAGAL;
  }
  if (t === "kebiasaan") {
    await toggleHabit(form({ id, date: today, done: on ? "0" : "1" }));
    const { data, error } = await db.from("habit_logs").select("habit_id").eq("habit_id", id).eq("log_date", today).limit(1);
    return !error && data.length > 0 === on ? { ok: true } : GAGAL;
  }
  if (t === "amalan") {
    const r = await tickAmalan(id, slots.length || !on ? slots : ["x"]);
    return { ok: r.ok, error: r.error };
  }
  if (t === "tantangan") {
    const c = (await getChallenges()).items.find((x) => x.id === id);
    if (!c) return { ok: false, error: "Tantangan tidak ditemukan." };
    const target = c.target ?? 1;
    const now = c.logs[today]?.value ?? 0;
    // Angka yang lebih dari target ditulis sendiri oleh member: jangan dihapus karena salah ketuk.
    if (c.kind === "number" && !on && now > target) return { ok: false, error: "Angkanya sudah kamu isi sendiri. Ubah lewat tombol Lihat, ya." };
    const back = Math.max(0, Number(more.value) || 0);
    const r = await logChallenge({ id, date: today, ...(c.kind === "slots" ? { slots } : c.kind === "number" ? { value: on ? Math.max(now, target) : back < target ? back : 0 } : { done: on }) });
    if (!r.ok) return { ok: false, error: r.error };
    for (const p of ["/dashboard", "/today", "/tantangan"]) revalidatePath(p);
    return { ok: true };
  }
  if (t === "tugas") {
    await setTaskStatus(form({ id, to: on ? "done" : "open" }));
    const { data } = await db.from("ws_tasks").select("status").eq("id", id).maybeSingle();
    const s = data?.status;
    if (on && s === "review") return { ok: true, review: true };
    return s === (on ? "done" : "open") ? { ok: true } : GAGAL;
  }
  if (t === "poin") {
    const { data: i } = await db.from("ws_task_items").select("task_id, ws_tasks(workspace_id)").eq("id", id).maybeSingle();
    const ws = (i as unknown as { ws_tasks: { workspace_id: string } | null } | null)?.ws_tasks?.workspace_id;
    if (!i || !ws) return { ok: false, error: "Poin ini sudah tidak ada." };
    await toggleItem(form({ ws, task: i.task_id as string, id, done: on ? "0" : "1" }));
    const { data } = await db.from("ws_task_items").select("done").eq("id", id).maybeSingle();
    return data && !!data.done === on ? { ok: true } : GAGAL;
  }
  return GAGAL;
}
