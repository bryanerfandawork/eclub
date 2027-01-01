"use server";

import { revalidatePath } from "next/cache";
import { getAccount, isAdmin } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { isCardHref, MAX_CARDS } from "@/lib/today-cards";
import { isTodayMenuHref, TODAY_MENU_SIZE } from "@/lib/today-menu";

/** Simpan 7 tombol fitur di Hari ini. `null` = kembali ke susunan awal. */
export async function saveTodayMenu(hrefs: string[] | null): Promise<{ ok: boolean; error?: string }> {
  if (hrefs !== null && (!Array.isArray(hrefs) || hrefs.length !== TODAY_MENU_SIZE || new Set(hrefs).size !== hrefs.length || !hrefs.every(isTodayMenuHref))) return { ok: false, error: `Pilih ${TODAY_MENU_SIZE} tombol dulu.` };
  return save({ today_menu: hrefs });
}

/** Simpan isi dan urutan kartu geser di Hari ini (Plus dan Pro AI). `null` = kembali ke susunan awal. */
export async function saveTodayCards(hrefs: string[] | null): Promise<{ ok: boolean; error?: string }> {
  if (hrefs !== null && (!Array.isArray(hrefs) || !hrefs.length || hrefs.length > MAX_CARDS || new Set(hrefs).size !== hrefs.length || !hrefs.every(isCardHref))) return { ok: false, error: `Pilih 1 sampai ${MAX_CARDS} kartu.` };
  if (!isDemoMode) {
    const acc = await getAccount();
    if (acc.plan !== "plus" && !isAdmin(acc.role)) return { ok: false, error: "Mengatur kartu terbuka di Plus." };
  }
  return save({ today_cards: hrefs });
}

async function save(data: Record<string, string[] | null>): Promise<{ ok: boolean; error?: string }> {
  if (isDemoMode) return { ok: true };
  const db = await createClient();
  const { error } = await db.auth.updateUser({ data });
  if (error) return { ok: false, error: "Belum tersimpan. Coba lagi sebentar." };
  // Halaman membaca pilihan dari token login (getMe), jadi tokennya diperbarui sekarang.
  await db.auth.refreshSession();
  revalidatePath("/today");
  return { ok: true };
}
