"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/lib/safe-path";
import { autoJoinInvite, inviteCodeFrom } from "@/lib/invite-join";
import { CAPTCHA_FAIL, CAPTCHA_WAIT, captchaFrom, captchaOn, isCaptchaError } from "@/lib/turnstile";

export type FormState = { error?: string; message?: string; /** true = halaman diperbarui di belakang (tidak menunggu server menggambar ulang). */ refresh?: boolean } | undefined;

const DEMO_MSG = "Mode demo: login belum aktif karena database belum disambungkan.";

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) redirect("/mulai");
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Email dan kata sandi wajib diisi." };
  const captchaToken = captchaFrom(formData);
  if (captchaOn() && !captchaToken) return { error: CAPTCHA_WAIT };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password, options: captchaToken ? { captchaToken } : undefined });
  if (error) {
    if (isCaptchaError(error)) return { error: CAPTCHA_FAIL };
    if (error.message.toLowerCase().includes("email not confirmed"))
      return { error: "Email belum dikonfirmasi. Cek kotak masuk email Anda." };
    return { error: "Email atau kata sandi salah." };
  }
  await autoJoinInvite(supabase);
  const jar = await cookies();
  const next = jar.get("eclub_next")?.value;
  if (next) jar.delete("eclub_next");
  redirect(safePath(next, "/mulai"));
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!fullName || !email) return { error: "Nama dan email wajib diisi." };
  if (password.length < 8) return { error: "Kata sandi minimal 8 karakter." };
  const captchaToken = captchaFrom(formData);
  if (captchaOn() && !captchaToken) return { error: CAPTCHA_WAIT };

  const origin = (await headers()).get("origin") ?? "";
  const jar = await cookies();
  const ref = jar.get("eclub_ref")?.value;
  // Daftar dari link undangan tim: dashboard awal dibuat sederhana (lihat SQL 024, ws_join).
  const viaInvite = jar.get("eclub_next")?.value?.startsWith("/gabung/");
  // Kode undangan ikut disimpan supaya akun baru otomatis jadi anggota setelah aktif.
  const inviteCode = inviteCodeFrom(jar.get("eclub_next")?.value);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, ...(ref ? { ref } : {}), ...(viaInvite ? { via_invite: "1" } : {}), ...(inviteCode ? { invite_code: inviteCode } : {}) }, emailRedirectTo: `${origin}/auth/callback`, ...(captchaToken ? { captchaToken } : {}) },
  });
  if (error) {
    if (isCaptchaError(error)) return { error: CAPTCHA_FAIL };
    if (error.message.toLowerCase().includes("registered")) return { error: "Email ini sudah terdaftar. Silakan masuk." };
    return { error: "Pendaftaran gagal. Coba lagi sebentar lagi." };
  }
  // Asal pendaftar (UTM) dicatat sekarang: tautan konfirmasi email bisa terbuka di browser lain tanpa cookie.
  if (data.user?.identities?.length) {
    const { recordAcquisition } = await import("@/lib/acquisition-server");
    await recordAcquisition(data.user.id);
  }
  if (data.session) {
    await autoJoinInvite(supabase);
    redirect("/lengkapi");
  }
  return { message: "Hampir selesai! Kami mengirim tautan konfirmasi ke email Anda. Klik tautan itu untuk mengaktifkan akun." };
}

export async function signOut() {
  if (!isDemoMode) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  // Lupakan "langsung ke Hari ini" supaya akun lain di HP yang sama mulai dari /mulai.
  (await cookies()).delete("eclub_start");
  redirect("/");
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Isi email Anda." };
  const captchaToken = captchaFrom(formData);
  if (captchaOn() && !captchaToken) return { error: CAPTCHA_WAIT };
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/atur-sandi`, ...(captchaToken ? { captchaToken } : {}) });
  if (isCaptchaError(error)) return { error: CAPTCHA_FAIL };
  // Pesan sama untuk email terdaftar maupun tidak, supaya daftar member tidak bisa ditebak.
  return { message: "Jika email ini terdaftar, kami sudah mengirim tautan untuk membuat kata sandi baru. Cek kotak masuk atau folder spam." };
}

export async function setNewPassword(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Kata sandi minimal 8 karakter." };
  if (password !== String(formData.get("confirm") ?? "")) return { error: "Kedua kata sandi belum sama." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message.toLowerCase().includes("different") ? "Gunakan kata sandi yang berbeda dari sebelumnya." : "Tautan sudah kedaluwarsa. Minta tautan baru dari halaman Lupa kata sandi." };
  redirect("/dashboard");
}
