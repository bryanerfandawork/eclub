"use server";

import { revalidatePath } from "next/cache";
import { PLACEMENT_KEY } from "@/lib/placement";
import { STAGE } from "@/lib/sef-path";
import { getSefNow } from "@/lib/sef-path-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";

/** Naik satu tahap. Syaratnya dihitung ulang di server, dan disimpan sebagai hasil Growth Stage yang baru supaya semua fitur ikut. */
export async function advanceStage(): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: belum bisa disimpan." };
  const now = await getSefNow();
  if (!now?.ready || !now.next) return { error: "Masih ada yang belum lengkap di tahap ini." };
  const db = await createClient();
  const { error } = await db.from("assessment_results").insert({ assessment_key: PLACEMENT_KEY, answers: {}, scores: { placement: now.next, from: now.at } });
  if (error) return { error: "Belum tersimpan. Coba lagi sebentar." };
  revalidatePath("/", "layout");
  return { message: `Selamat! Sekarang Anda di tahap ${STAGE[now.next].name}.` };
}
