"use server";

import { revalidatePath } from "next/cache";
import { todayJakarta } from "@/lib/format";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { addDaily } from "./growth";

export type StatusSave = { syukur: string[]; habits: string[]; plans: { text: string; tomorrow?: boolean }[] };

/**
 * "Ada kabar apa hari ini?" di Hari ini (13 Des 2026, Ridha): satu cerita, saran yang dicentang member disimpan sekaligus.
 * Syukur ditambahkan ke catatan syukur hari ini (maks 5 baris), kebiasaan dicentang, rencana ditambahkan.
 * Keuangan tidak lewat sini: sarannya membuka lembar Catat yang sudah ada (cek lalu Simpan semua).
 */
export async function saveStatus(input: StatusSave): Promise<{ ok: boolean; saved: number; error?: string }> {
  if (isDemoMode) return { ok: false, saved: 0, error: "Mode demo: data belum bisa disimpan." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, saved: 0, error: "Sesi berakhir. Silakan masuk lagi." };
  const today = todayJakarta();
  let saved = 0;
  const errors: string[] = [];

  const syukur = (input.syukur ?? []).map((s) => String(s).trim().slice(0, 200)).filter(Boolean).slice(0, 3);
  if (syukur.length) {
    const { data } = await supabase.from("gratitude_entries").select("items").eq("user_id", user.id).eq("entry_date", today).maybeSingle();
    const items = [...(((data?.items as string[] | null) ?? []) as string[]), ...syukur].slice(0, 5);
    const { error } = await supabase.from("gratitude_entries").upsert({ entry_date: today, items }, { onConflict: "user_id,entry_date" });
    if (error) errors.push("syukur");
    else saved += syukur.length;
  }

  const habits = (input.habits ?? []).filter((id) => /^[0-9a-f-]{36}$/.test(id)).slice(0, 10);
  for (const id of habits) {
    const { error } = await supabase.from("habit_logs").insert({ habit_id: id, log_date: today });
    // 23505 = sudah dicentang hari ini: anggap beres.
    if (!error || error.code === "23505") saved++;
    else errors.push("kebiasaan");
  }

  for (const plan of (input.plans ?? []).filter((x) => String(x?.text ?? "").trim()).slice(0, 3)) {
    const fd = new FormData();
    fd.set("title", String(plan.text).trim());
    fd.set("date", plan.tomorrow ? todayJakarta(1) : today);
    const r = await addDaily({}, fd);
    if (r?.error) errors.push(r.error);
    else saved++;
  }

  for (const p of ["/today", "/dashboard", "/kebiasaan"]) revalidatePath(p);
  if (errors.length && !saved) return { ok: false, saved, error: errors[0] === "syukur" || errors[0] === "kebiasaan" ? "Gagal menyimpan. Coba lagi sebentar." : errors[0] };
  return { ok: true, saved, error: errors.length ? "Sebagian belum tersimpan." : undefined };
}
