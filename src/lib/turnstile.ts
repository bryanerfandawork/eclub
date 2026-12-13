import "server-only";
import { headers } from "next/headers";

/**
 * Sisi server pengaman anti robot (Cloudflare Turnstile).
 * - Login, daftar, lupa sandi: token diteruskan ke Supabase (captchaToken); Supabase yang memeriksa
 *   kalau Captcha dinyalakan di Supabase > Authentication > Attack Protection. Jangan diperiksa dua kali
 *   di sini, karena token hanya sekali pakai.
 * - Form publik lain (kolaborasi, pesanan toko): diperiksa di sini dengan TURNSTILE_SECRET_KEY.
 * Kalau kunci belum diisi, semua lolos seperti biasa (fitur belum aktif).
 */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

export const captchaOn = () => !!SITE_KEY;

export const CAPTCHA_WAIT = "Pengecekan keamanan belum selesai. Tunggu 2 detik lalu coba lagi.";
export const CAPTCHA_FAIL = "Pengecekan keamanan gagal. Muat ulang halaman lalu coba lagi.";

export function captchaFrom(formData: FormData): string {
  return String(formData.get("cf-turnstile-response") ?? "").trim().slice(0, 4096);
}

/** Pesan Supabase untuk captcha ("captcha protection: request disallowed ...") → bahasa sederhana. */
export function isCaptchaError(e: { message?: string; code?: string } | null | undefined): boolean {
  if (!e) return false;
  return e.code === "captcha_failed" || (e.message ?? "").toLowerCase().includes("captcha");
}

/** Untuk form publik di luar Supabase Auth. true = lolos. */
export async function verifyCaptcha(token: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY ?? "";
  if (!secret || !SITE_KEY) return true;
  if (!token) return false;
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, cache: "no-store" });
    const data = (await res.json()) as { success?: boolean };
    return !!data.success;
  } catch {
    // Cloudflare tidak bisa dihubungi: jangan kunci pengunjung asli.
    return true;
  }
}
