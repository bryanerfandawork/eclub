import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { isNotifKind, type NotifKind } from "./notif-kinds";

/** Jenis notifikasi yang dimatikan member ini. null = SQL 150 belum dijalankan. */
export const getNotifOff = cache(async (): Promise<NotifKind[] | null> => {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return null;
  const db = await createClient();
  const { data, error } = await db.from("notif_prefs").select("off").eq("user_id", user.id).maybeSingle();
  if (error) return null;
  return ((data?.off ?? []) as unknown[]).filter(isNotifKind);
});
