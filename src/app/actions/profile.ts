"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/lib/safe-path";
import type { FormState } from "./auth";
import { normalizeWa } from "@/lib/whatsapp";

export async function updateProfile(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: perubahan belum bisa disimpan." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    full_name: String(formData.get("full_name") ?? "").trim().slice(0, 80) || null,
    segment: String(formData.get("segment") ?? "") || null,
    success_definition: String(formData.get("success_definition") ?? "").trim().slice(0, 1000) || null,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: "Gagal menyimpan. Coba lagi." };
  revalidatePath("/", "layout");
  return { message: "Profil tersimpan." };
}

export async function updateWhatsApp(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: perubahan belum bisa disimpan." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir. Silakan masuk lagi." };
  const raw = String(formData.get("whatsapp") ?? "").trim();
  const optIn = formData.get("wa_opt_in") === "on";
  const wa = raw ? normalizeWa(raw) : null;
  if (raw && !wa) return { error: "Nomor WhatsApp tidak valid. Contoh: 081234567890" };
  if (optIn && !wa) return { error: "Isi nomor WhatsApp dulu untuk mengaktifkan notifikasi." };
  const { error } = await supabase
    .from("profiles")
    .update({ whatsapp: wa, wa_opt_in: optIn, wa_daily: formData.get("wa_daily") === "on" })
    .eq("id", user.id);
  if (error) return { error: "Gagal menyimpan. Pastikan SQL tahap 9 sudah dijalankan." };
  if (wa && (await askWaCode(supabase, user.id, wa))) {
    revalidatePath("/profile");
    return { message: "Nomor tersimpan. Isi 4 angka yang kami kirim ke WhatsApp Anda." };
  }
  revalidatePath("/profile");
  return { message: optIn ? "Notifikasi WhatsApp aktif." : "Pengaturan WhatsApp tersimpan." };
}

/** Tanggal lahir & domisili (untuk ucapan ulang tahun dan info event di kota Anda). */
export async function updateBio(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: perubahan belum bisa disimpan." };
  const birth = String(formData.get("birth_date") ?? "");
  const province = String(formData.get("province") ?? "");
  const regency = String(formData.get("regency") ?? "");
  if (birth && (!/^\d{4}-\d{2}-\d{2}$/.test(birth) || birth > new Date().toISOString().slice(0, 10) || birth < "1920-01-01")) return { error: "Tanggal lahir tidak valid." };
  if (province && !/^\d{2}$/.test(province)) return { error: "Provinsi tidak valid." };
  if (regency && (!/^\d{2}\.\d{2}$/.test(regency) || !regency.startsWith(province + "."))) return { error: "Pilih kota/kabupaten sesuai provinsinya." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir. Silakan masuk lagi." };
  const { error } = await supabase.from("profiles").update({ birth_date: birth || null, province: province || null, regency: regency || null }).eq("id", user.id);
  if (error) return { error: "Gagal menyimpan. Pastikan SQL tahap 14 sudah dijalankan." };
  const gender = String(formData.get("gender") ?? "");
  if (gender === "L" || gender === "P") await supabase.from("profiles").update({ gender }).eq("id", user.id);
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  return { message: "Data diri tersimpan." };
}

/** Langkah "Lengkapi data diri" setelah daftar (WA, tanggal lahir, domisili). */
export async function completeOnboarding(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) redirect("/dashboard");
  const raw = String(formData.get("whatsapp") ?? "").trim();
  const wa = normalizeWa(raw);
  const birth = String(formData.get("birth_date") ?? "");
  const province = String(formData.get("province") ?? "");
  const regency = String(formData.get("regency") ?? "");
  if (!wa) return { error: "Nomor WhatsApp tidak valid. Contoh: 081234567890" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth) || birth > new Date().toISOString().slice(0, 10) || birth < "1920-01-01") return { error: "Isi tanggal lahir yang benar." };
  const g = String(formData.get("gender") ?? "");
  if (formData.has("gender_asked") && g !== "L" && g !== "P") return { error: "Pilih jenis kelamin." };
  if (!/^\d{2}$/.test(province)) return { error: "Pilih provinsi." };
  if (!/^\d{2}\.\d{2}$/.test(regency) || !regency.startsWith(province + ".")) return { error: "Pilih kota/kabupaten." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir. Silakan masuk lagi." };
  if (formData.has("username")) {
    const uname = String(formData.get("username") ?? "").trim().replace(/^@/, "").toLowerCase().slice(0, 30);
    if (!/^[a-z0-9_.]{3,20}$/.test(uname)) return { error: "Username 3-20 karakter: huruf kecil, angka, titik, atau garis bawah." };
    const { error: uErr } = await supabase.rpc("set_my_username", { p_username: uname });
    if (uErr) return { error: /dipakai/i.test(uErr.message) ? "Username sudah dipakai orang lain. Coba yang lain." : "Gagal menyimpan username. Coba lagi." };
  }
  const { error } = await supabase
    .from("profiles")
    .update({ whatsapp: wa, wa_opt_in: formData.get("wa_opt_in") === "on", birth_date: birth, province, regency })
    .eq("id", user.id);
  if (error) return { error: "Gagal menyimpan. Coba lagi sebentar lagi." };
  // Jenis kelamin (SQL 081) disimpan terpisah: bila SQL belum dijalankan, pendaftaran tetap jalan.
  const gender = String(formData.get("gender") ?? "");
  if (gender === "L" || gender === "P") await supabase.from("profiles").update({ gender }).eq("id", user.id);
  // Asal pendaftar: jawaban "Tahu EClub dari mana?" + cookie UTM (cadangan bila belum tercatat saat daftar).
  const { recordAcquisition } = await import("@/lib/acquisition-server");
  await recordAcquisition(user.id, String(formData.get("heard_from") ?? "") || null);
  const ask = await askWaCode(supabase, user.id, wa);
  revalidatePath("/", "layout");
  // Kode dikirim: isi dulu 4 angkanya (boleh dilewati), baru lanjut.
  redirect(ask ? "/lengkapi?kode=1" : safeNext(formData.get("next")));
}

/** Nomor baru atau diganti: kirim kode cek nomor (SQL 152). false = tidak perlu / tidak bisa minta kode, sambutan langsung dikirim. */
async function askWaCode(supabase: Awaited<ReturnType<typeof createClient>>, uid: string, wa: string): Promise<boolean> {
  const { sendWaCode, unverifiedWa } = await import("@/lib/wa-verify");
  if (await unverifiedWa(supabase, uid)) {
    const r = await sendWaCode(uid, wa);
    // Baru saja meminta kode (belum 1 menit): kode sebelumnya masih bisa diisi, atau minta lagi sebentar lagi.
    if (r === "sent" || r === "wait") return true;
    if (r !== "off") return false;
  }
  const { notifyWelcome } = await import("@/lib/whatsapp");
  await notifyWelcome(uid, wa);
  return false;
}

function safeNext(v: FormDataEntryValue | null) {
  return safePath(v);
}
