import { NextResponse, type NextRequest } from "next/server";
import { getJourney, SETUP_KEY } from "@/lib/steps-server";
import { getAssessmentResults } from "@/lib/data";
import { isDemoMode } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

/**
 * Pintu masuk aplikasi (ikon HP, setelah login, notifikasi): setup 5 langkah selesai → Hari ini, belum → Home.
 * Kecepatan: dulu ini halaman di dalam layout aplikasi, jadi seluruh menu dimuat dua kali (di /mulai lalu di /today).
 * Sekarang cukup satu pengecekan ringan. Setup selesai bersifat permanen, jadi disimpan di cookie
 * dan middleware langsung mengarahkan ke /today pada kunjungan berikutnya.
 */
export async function GET(request: NextRequest) {
  // Cek cepat dulu: tanda "setup selesai" (satu baris). Hanya bila belum ada, hitung 5 langkah lengkap.
  const marked = !isDemoMode && (await getAssessmentResults(SETUP_KEY, 1)).length > 0;
  const setupDone = marked || (await getJourney()).setupDone;
  const to = setupDone ? "/today" : "/dashboard";
  const res = NextResponse.redirect(new URL(to, request.url));
  if (setupDone) res.cookies.set("eclub_start", "today", { maxAge: 60 * 60 * 24 * 365, path: "/", sameSite: "lax", httpOnly: true, secure: true });
  return res;
}
