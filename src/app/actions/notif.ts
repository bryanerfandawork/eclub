"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";
import { getNotifOff } from "@/lib/notif-server";
import { isNotifKind, type NotifKind } from "@/lib/notif-kinds";

/** Nyalakan atau matikan satu jenis notifikasi untuk semua HP member ini (SQL 150). */
export async function saveNotif(kind: NotifKind, on: boolean): Promise<{ ok: boolean; error?: string }> {
  if (isDemoMode) return { ok: true };
  if (!isNotifKind(kind)) return { ok: false, error: "Jenis notifikasi tidak dikenal." };
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const now = await getNotifOff();
  if (!now) return { ok: false, error: "Aktif setelah admin menjalankan SQL 150." };
  const off = on ? now.filter((k) => k !== kind) : [...new Set([...now, kind])];
  const db = await createClient();
  const { error } = await db.from("notif_prefs").upsert({ user_id: user.id, off, updated_at: new Date().toISOString() });
  if (error) return { ok: false, error: "Belum tersimpan. Coba lagi sebentar." };
  revalidatePath("/profile/notifikasi");
  revalidatePath("/amalan");
  return { ok: true };
}
