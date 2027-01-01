"use server";

import { revalidatePath } from "next/cache";
import { MAX_PICKS, choices, validStarts } from "@/lib/day-guide";
import { canOwnHours } from "@/lib/day-guide-server";
import { getFeedPlan } from "@/lib/feed-plan-server";
import { todayJakarta } from "@/lib/format";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

type Result = { ok?: true; error?: string };
const DEMO: Result = { error: "Mode demo: belum bisa disimpan." };
const why = (m: string): Result => ({ error: /schema cache|does not exist/i.test(m) ? "Bagian ini aktif setelah admin menjalankan SQL 179." : "Belum tersimpan. Coba lagi sebentar." });
const refresh = () => ["/today", "/panduan-hari"].forEach((p) => revalidatePath(p));

/** Simpan 1 sampai 3 hal penting hari ini. Hanya id yang memang ada di daftar hari ini. */
export async function savePicks(ids: string[]): Promise<Result> {
  if (isDemoMode) return DEMO;
  const plan = await getFeedPlan();
  // Yang sudah selesai tetap boleh tersimpan, supaya mengubah pilihan siang hari tidak menghapus yang sudah beres.
  const known = new Set([...choices(plan).map((c) => c.id), ...plan.rencana.items.map((i) => i.id)].filter((id) => /^[0-9a-f-]{36}$/i.test(id)));
  const items = [...new Set((Array.isArray(ids) ? ids : []).map(String))].filter((id) => known.has(id)).slice(0, MAX_PICKS);
  const db = await createClient();
  const { error } = await db.from("day_picks").upsert({ day: todayJakarta(), items, updated_at: new Date().toISOString() }, { onConflict: "user_id,day" });
  if (error) return why(error.message);
  refresh();
  return { ok: true };
}

/** Jam mulai 4 bagian hari (menit). Kosong = kembali ke jam bawaan. */
export async function saveHours(starts: number[] | null): Promise<Result> {
  if (isDemoMode) return DEMO;
  if (!(await canOwnHours())) return { error: "Mengatur jam sendiri khusus member Plus." };
  const db = await createClient();
  if (starts === null) {
    const { error } = await db.from("day_guide").delete().not("user_id", "is", null);
    if (error) return why(error.message);
  } else {
    if (!validStarts(starts)) return { error: "Jamnya harus berurutan: pagi, kerja fokus, urusan tim, lalu malam." };
    const { error } = await db.from("day_guide").upsert({ starts, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) return why(error.message);
  }
  refresh();
  return { ok: true };
}
