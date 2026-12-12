"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";

/**
 * Aktivitas sendiri (SQL 074): pengganti "Pekerjaan & aktivitas" lama di Langkah 4.
 * Satu kata "Aktivitas" = satu tempat. Sendiri = gratis, cukup nama + mimpi. "Ajak tim" (Plus) mengubahnya
 * jadi aktivitas tim lengkap (tugas, laporan, ACC, rapat) tanpa kehilangan data.
 */
function revalidateWorks(id?: string) {
  for (const p of ["/rutinitas", "/today", "/dashboard", "/tim"]) revalidatePath(p);
  if (id) revalidatePath(`/tim/${id}`, "layout");
}

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);

export async function addWork(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  if (!name) return { error: "Tulis nama aktivitasnya." };
  const dream = String(formData.get("dream_id") ?? "");
  const icon = String(formData.get("icon") ?? "").trim().slice(0, 16);
  const supabase = await createClient();
  const { error } = await supabase.rpc("ws_create_solo", { p_name: name, p_dream: isId(dream) ? dream : null, p_icon: icon && !/[<>"'`]/.test(icon) ? icon : null });
  if (error) {
    if (error.code === "PGRST202" || /function|schema cache/i.test(error.message ?? "")) return { error: "Fitur ini aktif setelah admin menjalankan SQL 074." };
    return { error: /Maksimal|Tulis nama/.test(error.message ?? "") ? error.message : "Gagal menyimpan. Coba lagi sebentar." };
  }
  revalidateWorks();
  return { message: "Aktivitas ditambahkan ✓" };
}

export async function archiveWork(formData: FormData) {
  if (isDemoMode) return;
  const id = String(formData.get("id") ?? "");
  if (!isId(id)) return;
  const supabase = await createClient();
  await supabase.from("workspaces").update({ archived: formData.get("restore") !== "1" }).eq("id", id);
  revalidateWorks(id);
}

/** Ubah nama / mimpi / ikon Aktivitas sendiri. */
export async function updateSolo(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  if (!isId(id) || !name) return { error: "Nama wajib diisi." };
  const dream = String(formData.get("dream_id") ?? "");
  const icon = String(formData.get("icon") ?? "").trim().slice(0, 16);
  const supabase = await createClient();
  const { error } = await supabase
    .from("workspaces")
    .update({ name, dream_id: isId(dream) ? dream : null, icon: icon && !/[<>"'`]/.test(icon) ? icon : "💼" })
    .eq("id", id);
  if (error) return { error: "Gagal menyimpan. Coba lagi." };
  revalidateWorks(id);
  return { message: "Tersimpan ✓" };
}

/** "Ajak tim": Aktivitas sendiri jadi aktivitas tim (Plus). Rencana harian lama tetap tersambung. */
export async function makeTeam(formData: FormData) {
  if (isDemoMode) return;
  const id = String(formData.get("id") ?? "");
  if (!isId(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("workspaces").update({ solo: false, kind_label: "Aktivitas" }).eq("id", id);
  if (error) redirect(`/tim/${id}?pesan=${encodeURIComponent(/Plus/.test(error.message ?? "") ? "Mengajak tim khusus member Plus." : "Gagal mengubah. Coba lagi.")}`);
  revalidateWorks(id);
  redirect(`/tim/${id}?tab=anggota&baru=1`);
}
