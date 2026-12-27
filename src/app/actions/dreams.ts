"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";
import { addSavingToChallenge } from "./challenge";
import { getLimit, UPGRADE_HINT } from "@/lib/plans";
import { EMERGENCY_CAT } from "@/lib/types";

const DEMO_MSG = "Mode demo: data belum bisa disimpan sampai database disambungkan.";

function money(v: FormDataEntryValue | null) {
  const digits = String(v ?? "").replace(/[^\d]/g, "");
  return digits ? Number(digits) : null;
}

function revalidateDreams(id?: string) {
  revalidatePath("/dashboard");
  revalidatePath("/goals");
  if (id) revalidatePath(`/goals/${id}`);
}

/** Jadikan dana darurat target tabungan (atau perbarui targetnya). Tidak dihitung batas mimpi. */
export async function saveEmergencyFund(target: number): Promise<{ ok?: boolean; id?: string; error?: string }> {
  if (isDemoMode) return { error: DEMO_MSG };
  const amount = Math.round(Number(target) || 0);
  if (amount <= 0 || amount > 100_000_000_000) return { error: "Isi pengeluaran bulanan dulu agar targetnya bisa dihitung." };
  const supabase = await createClient();
  const { data: found } = await supabase.from("dreams").select("id").eq("category", EMERGENCY_CAT).limit(1).maybeSingle();
  if (found) {
    const { error } = await supabase.from("dreams").update({ target_amount: amount }).eq("id", found.id);
    if (error) return { error: "Gagal memperbarui target. Coba lagi." };
    revalidateDreams(found.id);
    revalidatePath("/income");
    return { ok: true, id: found.id };
  }
  const d = new Date(Date.now() + 7 * 3600_000);
  d.setUTCMonth(d.getUTCMonth() + 12);
  const { data, error } = await supabase
    .from("dreams")
    .insert({
      title: "Dana darurat",
      category: EMERGENCY_CAT,
      why: "Bantalan saat ada kejadian tak terduga (sakit, kehilangan pekerjaan, bulan sepi), supaya mimpi lain tidak ikut terganggu.",
      target_amount: amount,
      saved_amount: 0,
      target_date: d.toISOString().slice(0, 10),
    })
    .select("id")
    .single();
  if (error || !data) return { error: "Gagal membuat target dana darurat. Coba lagi." };
  revalidateDreams(data.id);
  revalidatePath("/income");
  return { ok: true, id: data.id };
}

export async function createDream(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Tuliskan mimpi Anda terlebih dahulu." };
  // 21 Des 2026: dana & tanggal boleh diisi nanti (member baru merasa dicecar). Isian "Beri angka & tanggal" ada di daftar Lengkapi kapan saja.

  const supabase = await createClient();
  const limit = await getLimit("dreams");
  const { count } = await supabase.from("dreams").select("id", { count: "exact", head: true }).neq("category", EMERGENCY_CAT);
  if (limit != null && (count ?? 0) >= limit) return { error: `Paket Anda bisa menyimpan ${limit} mimpi. ${UPGRADE_HINT}` };
  const isFirst = (count ?? 0) === 0;
  const { data, error } = await supabase
    .from("dreams")
    .insert({
      title: title.slice(0, 120),
      category: String(formData.get("category") ?? "Lainnya"),
      why: String(formData.get("why") ?? "").trim().slice(0, 1000) || null,
      target_amount: money(formData.get("target_amount")),
      saved_amount: money(formData.get("saved_amount")) ?? 0,
      target_date: String(formData.get("target_date") ?? "") || null,
    })
    .select("id")
    .single();
  if (error || !data) return { error: "Gagal menyimpan mimpi. Coba lagi." };

  // Langkah kecil (rencana aksi) dari formulir: maksimal 5, yang kosong diabaikan. first_step = formulir lama.
  const steps = [...formData.getAll("steps"), formData.get("first_step")]
    .map((x) => String(x ?? "").trim().slice(0, 160))
    .filter((x, i, arr) => x && arr.indexOf(x) === i)
    .slice(0, 5);
  if (steps.length) await supabase.from("dream_actions").insert(steps.map((title) => ({ dream_id: data.id, title })));

  revalidateDreams();
  redirect(`/goals/${data.id}${isFirst ? "?pertama=1" : "?baru=1"}`);
}

/** Isi / ubah target dana & tanggal untuk mimpi yang sudah ada. */
export async function setDreamTarget(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const id = String(formData.get("id"));
  const amount = money(formData.get("target_amount"));
  const date = String(formData.get("target_date") ?? "");
  if (!amount) return { error: "Isi perkiraan dana yang dibutuhkan." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date <= new Date().toISOString().slice(0, 10)) return { error: "Pilih tanggal target di masa depan." };
  const supabase = await createClient();
  const { error } = await supabase.from("dreams").update({ target_amount: amount, target_date: date }).eq("id", id);
  if (error) return { error: "Gagal menyimpan. Coba lagi." };
  revalidateDreams(id);
  return { message: "Target tersimpan. Sekarang EClub bisa menghitung tabungan per bulan." };
}

export async function updateSaved(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const id = String(formData.get("id"));
  const add = money(formData.get("amount"));
  if (!add) return { error: "Masukkan nominal." };
  const supabase = await createClient();
  const { data: dream } = await supabase.from("dreams").select("saved_amount").eq("id", id).single();
  if (!dream) return { error: "Mimpi tidak ditemukan." };
  const { error } = await supabase
    .from("dreams")
    .update({ saved_amount: Number(dream.saved_amount) + add })
    .eq("id", id);
  if (error) return { error: "Gagal menyimpan. Coba lagi." };
  await addSavingToChallenge(add);
  revalidateDreams(id);
  return { message: "Tabungan diperbarui." };
}

export async function setDreamStatus(formData: FormData) {
  if (isDemoMode) return;
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (!["active", "achieved", "paused"].includes(status)) return;
  const supabase = await createClient();
  await supabase.from("dreams").update({ status }).eq("id", id);
  revalidateDreams(id);
}

export async function deleteDream(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.from("dreams").delete().eq("id", String(formData.get("id")));
  revalidateDreams();
  redirect("/goals");
}

export async function addAction(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const dreamId = String(formData.get("dream_id"));
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Tuliskan langkahnya." };
  const supabase = await createClient();
  const { error } = await supabase.from("dream_actions").insert({ dream_id: dreamId, title: title.slice(0, 160) });
  if (error) return { error: "Gagal menambah langkah." };
  revalidateDreams(dreamId);
  return { message: "ok" };
}

export async function toggleAction(formData: FormData) {
  if (isDemoMode) return;
  const id = String(formData.get("id"));
  const done = formData.get("done") === "true";
  const supabase = await createClient();
  const { data } = await supabase.from("dream_actions").update({ done: !done }).eq("id", id).select("dream_id").single();
  revalidateDreams(data?.dream_id);
}

export async function deleteAction(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  const { data } = await supabase
    .from("dream_actions")
    .delete()
    .eq("id", String(formData.get("id")))
    .select("dream_id")
    .single();
  revalidateDreams(data?.dream_id);
}
