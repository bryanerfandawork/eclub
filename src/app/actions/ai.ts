"use server";

import { revalidatePath } from "next/cache";
import { todayJakarta } from "@/lib/format";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { cleanActions, type AiAction } from "@/lib/ai-actions";
import { addDaily } from "./growth";
import { addHabit } from "./habits";
import { addAction } from "./dreams";

/**
 * Simpan satu usulan asisten AI setelah pengguna menekan Simpan.
 * Memakai aksi yang sama dengan formulir biasa, jadi aturan & batas paket tetap berlaku.
 * (Transaksi keuangan disimpan lewat lembar Catat supaya kantong & kategori bisa dicek dulu.)
 */
export async function applyAiAction(input: AiAction): Promise<{ ok?: boolean; error?: string }> {
  if (isDemoMode) return { error: "Mode demo: belum bisa menyimpan." };
  const [a] = cleanActions([input]);
  if (!a) return { error: "Usulan tidak valid." };
  const fd = new FormData();
  if (a.type === "rencana") {
    fd.set("title", a.judul);
    fd.set("date", a.tanggal && a.tanggal >= todayJakarta() ? a.tanggal : todayJakarta());
    if (a.dream_id) fd.set("dream_id", a.dream_id);
    const r = await addDaily(undefined, fd);
    return r?.error ? { error: r.error } : { ok: true };
  }
  if (a.type === "kebiasaan") {
    fd.set("name", a.judul);
    fd.set("emoji", a.emoji || "✅");
    if (a.dream_id) fd.set("dream_id", a.dream_id);
    const r = await addHabit(undefined, fd);
    return r?.error ? { error: r.error } : { ok: true };
  }
  if (a.type === "langkah_mimpi") {
    if (!a.dream_id) return { error: "Pilih mimpinya dulu." };
    fd.set("dream_id", a.dream_id);
    fd.set("title", a.judul);
    const r = await addAction(undefined, fd);
    return r?.error ? { error: r.error } : { ok: true };
  }
  if (a.type === "syukur") {
    // Ditambahkan ke Jurnal Syukur hari ini (tidak menimpa yang sudah ditulis).
    const supabase = await createClient();
    const today = todayJakarta();
    const { data } = await supabase.from("gratitude_entries").select("items, mood").eq("entry_date", today).maybeSingle();
    const items = [...((data?.items as string[] | null) ?? []), a.judul.slice(0, 200)].filter((x, i, arr) => arr.indexOf(x) === i).slice(0, 6);
    const { error } = await supabase.from("gratitude_entries").upsert({ entry_date: today, items, mood: data?.mood ?? null }, { onConflict: "user_id,entry_date" });
    if (error) return { error: "Gagal menyimpan syukur." };
    for (const p of ["/kebiasaan", "/today"]) revalidatePath(p);
    return { ok: true };
  }
  return { error: "Transaksi disimpan lewat lembar Catat." };
}
