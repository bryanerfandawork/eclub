import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DayClose } from "./feed-plan";
import { todayJakarta } from "./format";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";

/** Hari yang ditutup, 3 hari terakhir (SQL 176). null = SQL belum dijalankan, tombolnya tidak ditampilkan. */
export const getDayCloses = cache(async (): Promise<DayClose[] | null> => {
  if (isDemoMode) return [];
  const db = await createClient();
  const { data, error } = await db.from("day_closes").select("day, totals, foods, moved").gte("day", todayJakarta(-2));
  return error ? null : ((data ?? []) as DayClose[]);
});

/** Anggota yang sudah menutup hari ini: pengingat yang bisa menunggu besok tidak dikirim lagi malam ini. */
export async function closedToday(admin: SupabaseClient, ids: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await admin.from("day_closes").select("user_id").eq("day", todayJakarta()).in("user_id", ids.slice(i, i + 200));
    for (const r of data ?? []) out.add(r.user_id as string);
  }
  return out;
}
