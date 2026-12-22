"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getAccount, isAdmin } from "@/lib/plans";
import { START_CHOICES, START_KEY } from "@/lib/start-choice";

/** Simpan jawaban "Mau mulai dari mana?" lalu buka halaman pilihan (versi Gratis bila akun Gratis). Boleh diganti kapan saja. */
export async function saveStartChoice(formData: FormData) {
  const raw = String(formData.get("choice") ?? "");
  const c = START_CHOICES.find((x) => x.key === raw);
  const choice = c ? c.key : "lewati";
  if (!isDemoMode) {
    const supabase = await createClient();
    await supabase.from("assessment_results").delete().eq("assessment_key", START_KEY);
    await supabase.from("assessment_results").insert({ assessment_key: START_KEY, answers: {}, scores: { choice } });
  }
  for (const p of ["/dashboard", "/journey", "/today"]) revalidatePath(p);
  if (!c) redirect("/dashboard");
  const acc = await getAccount();
  const free = acc.plan !== "plus" && !isAdmin(acc.role);
  redirect(free && c.hrefFree ? c.hrefFree : c.href);
}
