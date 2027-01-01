"use server";

import { revalidatePath } from "next/cache";
import { JALUR, JALUR_KEY, JALUR_NAME } from "@/lib/jalur/data";
import { scoreJalur, validJalur } from "@/lib/jalur/score";
import { getJalur, getJalurHistory, recentJalur } from "@/lib/jalur/server";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { addDaily } from "./growth";

/** Nilai dihitung ulang di server dari jawaban. */
export async function submitJalur(raw: unknown): Promise<{ ok?: true; error?: string }> {
  const answers = validJalur(raw);
  if (!answers) return { error: "Masih ada nomor yang belum terisi. Periksa lagi, ya." };
  if (isDemoMode) return { ok: true };
  const [limit, rows, acc] = await Promise.all([getLimit("jalur_test"), getJalurHistory(), getAccount()]);
  if (!isAdmin(acc.role) && limit !== null && recentJalur(rows) >= limit) return { error: limit === 0 ? `${JALUR_NAME} khusus member EClub Plus.` : `${JALUR_NAME} di paket Gratis bisa diisi ${limit} kali dalam 3 bulan. Plus bisa mengulang kapan saja.` };
  const supabase = await createClient();
  const { error } = await supabase.from("assessment_results").insert({ assessment_key: JALUR_KEY, answers, scores: scoreJalur(answers) });
  if (error) return { error: "Hasil belum tersimpan. Coba lagi sebentar." };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Langkah kecil dari jalur utama masuk ke Hari ini (ikut batas rencana harian paket). */
export async function addJalurStep(): Promise<{ ok?: true; error?: string }> {
  const row = await getJalur();
  if (!row) return { error: "Isi tesnya dulu, ya." };
  const fd = new FormData();
  fd.set("title", JALUR[row.result.rank[0]].today);
  const res = await addDaily(undefined, fd);
  return res?.error ? { error: res.error } : { ok: true };
}
