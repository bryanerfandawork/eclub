"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { hourJakarta, FOODS } from "@/lib/avatar";
import { getDayCloses } from "@/lib/day-close-server";
import { CLOSE_HOUR, halfDone, type Moved } from "@/lib/feed-plan";
import { getFeedPlan } from "@/lib/feed-plan-server";
import { getDreamDay } from "@/lib/dream-daily-server";
import { todayJakarta } from "@/lib/format";
import { followupDaily } from "./growth";
import { rescheduleTask, setTaskStatus } from "./team";

export type CloseResult = { ok: boolean; error?: string; /** Tugas yang berhasil dipindah. */ moved?: number; /** Yang tidak bisa dipindah. */ stuck?: number; /** Hasil hari ini untuk mimpi utama, misalnya "1 langkah dan Rp10.000". */ closer?: string };
const DEMO: CloseResult = { ok: false, error: "Mode demo: hari belum bisa ditutup." };
const form = (v: Record<string, string>) => {
  const f = new FormData();
  for (const [k, x] of Object.entries(v)) f.set(k, x);
  return f;
};
const refresh = () => {
  for (const p of ["/dashboard", "/today", "/kebiasaan", "/tim"]) revalidatePath(p);
};

/**
 * Tutup hari ini (Ridha, 1 Jan 2027). Jumlahnya dihitung ulang di sini, bukan dari layar.
 * Tugas dipindah lewat aksi aslinya ("Lanjut besok"), jadi izin dan kabar ke tim tetap sama. Tugas rutin tidak dipindah.
 */
export async function closeDay(ids: string[]): Promise<CloseResult> {
  if (isDemoMode) return DEMO;
  if (hourJakarta() < CLOSE_HOUR) return { ok: false, error: `Hari bisa ditutup mulai jam ${CLOSE_HOUR}.00 WIB.` };
  const today = todayJakarta();
  const closes = await getDayCloses();
  if (!closes) return { ok: false, error: "Aktif setelah admin menjalankan SQL 176." };
  if (closes.some((c) => c.day === today)) return { ok: true, moved: 0 };
  const plan = await getFeedPlan();
  const db = await createClient();
  const { error } = await db.from("day_closes").insert({
    day: today,
    totals: Object.fromEntries(FOODS.map((f) => [f.key, { done: plan[f.key].done, total: plan[f.key].total }])),
    foods: FOODS.filter((f) => plan[f.key].reported && halfDone(plan[f.key])).map((f) => f.key),
  });
  // 23505 = sudah ditutup dari HP lain.
  if (error) return error.code === "23505" ? { ok: true, moved: 0 } : { ok: false, error: "Belum tersimpan. Coba lagi sebentar." };

  const want = new Set((Array.isArray(ids) ? ids : []).map(String));
  const go = plan.rencana.items.filter((i) => !i.done && i.move && want.has(i.id)).slice(0, 50);
  const tomorrow = todayJakarta(1);
  const pick = (t: Moved["t"]) => go.filter((i) => i.move === t).map((i) => i.id);
  const [p, t] = [pick("rencana"), pick("tugas")];
  const read = async () => {
    const [a, b] = await Promise.all([
      p.length ? db.from("daily_actions").select("id, action_date").in("id", p) : { data: [] },
      t.length ? db.from("ws_tasks").select("id, plan_date").in("id", t) : { data: [] },
    ]);
    return new Map([...((a.data ?? []) as { id: string; action_date: string }[]).map((x) => [x.id, x.action_date] as const), ...((b.data ?? []) as { id: string; plan_date: string }[]).map((x) => [x.id, x.plan_date] as const)]);
  };
  const before = go.length ? await read() : new Map<string, string>();
  for (const i of go) {
    try {
      if (i.move === "rencana") await followupDaily(form({ id: i.id, to: "tomorrow" }));
      else await setTaskStatus(form({ id: i.id, to: "tomorrow" }));
    } catch (e) {
      // Satu tugas gagal tidak menghentikan yang lain. Yang tidak pindah dihitung di bawah.
      console.error("tutup hari: pindah tugas", e);
    }
  }
  const after = go.length ? await read() : before;
  const moved: Moved[] = go.filter((i) => after.get(i.id) === tomorrow).map((i) => ({ t: i.move!, id: i.id, from: before.get(i.id) ?? today }));
  if (moved.length) await db.from("day_closes").update({ moved }).eq("day", today);
  const dream = await getDreamDay().catch(() => null);
  refresh();
  return { ok: true, moved: moved.length, stuck: go.length - moved.length, closer: dream?.closer ? `Hari ini lebih dekat ke ${dream.dream.title}: ${dream.closer} ✨` : undefined };
}

/** Buka lagi sebelum hari berganti. Tugas yang tadi dipindah dikembalikan, kecuali yang sudah diubah lagi setelahnya. */
export async function reopenDay(): Promise<CloseResult> {
  if (isDemoMode) return DEMO;
  const today = todayJakarta();
  const row = (await getDayCloses())?.find((c) => c.day === today);
  if (!row) return { ok: false, error: "Hari itu sudah berganti, atau memang belum ditutup." };
  const db = await createClient();
  const tomorrow = todayJakarta(1);
  for (const m of row.moved) {
    try {
      if (m.t === "rencana") await db.from("daily_actions").update({ action_date: m.from }).eq("id", m.id).eq("done", false).eq("action_date", tomorrow);
      else {
        const { data } = await db.from("ws_tasks").select("status, plan_date").eq("id", m.id).maybeSingle();
        if (data?.status === "open" && data.plan_date === tomorrow) await rescheduleTask(form({ id: m.id, date: m.from }));
      }
    } catch (e) {
      console.error("buka hari: kembalikan tugas", e);
    }
  }
  const { error } = await db.from("day_closes").delete().eq("day", today);
  if (error) return { ok: false, error: "Belum terbuka. Coba lagi sebentar." };
  refresh();
  return { ok: true };
}
