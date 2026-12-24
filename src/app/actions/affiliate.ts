"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { notifyPayout } from "@/lib/whatsapp";
import type { FormState } from "./auth";

export async function requestPayout(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: pencairan belum bisa diajukan." };
  const amount = Number(formData.get("amount")) || 0;
  const bank = [formData.get("bank"), formData.get("account"), formData.get("holder")].map((x) => String(x ?? "").trim()).filter(Boolean).join(" · ");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_payout", { p_amount: amount, p_bank: bank });
  if (error) return { error: error.message.includes("function") ? "Fitur affiliate belum aktif (SQL tahap 13)." : error.message };
  await notifyPayout(String(data), "requested");
  revalidatePath("/affiliate");
  return { message: "Permintaan terkirim ✓ Admin akan mentransfer dalam 1–3 hari kerja." };
}

export async function adminProcessPayout(formData: FormData) {
  if (isDemoMode) return;
  const id = String(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_process_payout", { p_id: id, p_status: String(formData.get("status")), p_note: String(formData.get("note") ?? "") });
  if (!error) await notifyPayout(id, "processed");
  revalidatePath("/admin/affiliate");
}

/** Ganti kode affiliate/kupon sendiri: sekali saja, dan hanya bila kode lama belum pernah dipakai. */
export async function changeRefCode(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: kode belum bisa diganti." };
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{4,15}$/.test(code)) return { error: "Kode 4-15 karakter, hanya huruf dan angka (tanpa spasi)." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_my_ref_code", { p_code: code });
  if (error) return { error: error.message.includes("function") ? "Fitur ini aktif setelah SQL 021 dijalankan." : error.message };
  revalidatePath("/affiliate");
  return { message: `Kode berhasil diganti menjadi ${code} ✓` };
}

/** Admin memasang / memindahkan / melepas pengajak seorang member (SQL 128). Kosongkan pengajak untuk melepas. */
export async function adminSetReferrer(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo." };
  const member = String(formData.get("member") ?? "").trim();
  const referrer = String(formData.get("referrer") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  if (!member) return { error: "Isi email, kode affiliate, atau username member." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_set_referrer", { p_member: member, p_referrer: referrer, p_note: note });
  if (error) return { error: error.message.includes("function") ? "Fitur ini aktif setelah SQL 128 dijalankan." : error.message };
  revalidatePath("/admin/affiliate");
  const d = (data ?? {}) as { member?: string; referrer?: string | null };
  return { message: d.referrer ? `Pengajak ${d.member ?? "member"} sekarang ${d.referrer} ✓` : `Pengajak ${d.member ?? "member"} dilepas ✓` };
}

/** Tampilkan / samarkan nama sendiri di papan affiliate (SQL 130). */
export async function setAffiliateBoard(on: boolean): Promise<{ ok: boolean; error?: string }> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { error } = await supabase.from("profiles").update({ affiliate_board: on === true }).eq("id", user.id);
  if (error) return { ok: false, error: "Gagal menyimpan. Coba lagi sebentar lagi." };
  revalidatePath("/affiliate");
  return { ok: true };
}
