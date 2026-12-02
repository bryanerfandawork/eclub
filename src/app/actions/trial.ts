"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";

/** Mulai Trial Plus (sekali per akun; syarat dicek di database). */
export async function startTrial(): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: trial belum bisa dimulai." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("start_plus_trial");
  if (error) {
    if (/function|does not exist/i.test(error.message)) return { error: "Trial Plus aktif setelah SQL 041 dijalankan." };
    return { error: error.message.replace(/^.*?ERROR:\s*/i, "") };
  }
  revalidatePath("/", "layout");
  redirect("/today?trial=mulai");
}
