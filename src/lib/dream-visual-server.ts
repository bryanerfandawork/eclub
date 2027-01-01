import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";

/** Foto milik sendiri per mimpi: id mimpi ke nomor versinya (dipakai di alamat gambar). Isinya dibaca lewat /api/mimpi/[id]. */
export const getDreamPhotos = cache(async (): Promise<Map<string, number>> => {
  if (isDemoMode) return new Map();
  const db = await createClient();
  const { data } = await db.from("dream_photos").select("dream_id, updated_at");
  return new Map(((data ?? []) as { dream_id: string; updated_at: string }[]).map((r) => [r.dream_id, Date.parse(r.updated_at)]));
});

/** Berapa hari mimpi ini sudah digerakkan (SQL 179). */
export async function getDreamDays(id: string): Promise<number> {
  if (isDemoMode) return 6;
  const db = await createClient();
  const { data } = await db.rpc("dream_days", { p_dream: id });
  return Number(data) || 0;
}
