"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { isTodayMenuHref, TODAY_MENU_SIZE } from "@/lib/today-menu";

/** Simpan 7 tombol fitur di Hari ini. `null` = kembali ke susunan awal. */
export async function saveTodayMenu(hrefs: string[] | null): Promise<{ ok: boolean; error?: string }> {
  if (hrefs !== null && (!Array.isArray(hrefs) || hrefs.length !== TODAY_MENU_SIZE || new Set(hrefs).size !== hrefs.length || !hrefs.every(isTodayMenuHref))) return { ok: false, error: `Pilih ${TODAY_MENU_SIZE} tombol dulu.` };
  if (isDemoMode) return { ok: true };
  const db = await createClient();
  const { error } = await db.auth.updateUser({ data: { today_menu: hrefs } });
  if (error) return { ok: false, error: "Belum tersimpan. Coba lagi sebentar." };
  // Halaman membaca pilihan dari token login (getMe), jadi tokennya diperbarui sekarang.
  await db.auth.refreshSession();
  revalidatePath("/today");
  return { ok: true };
}
