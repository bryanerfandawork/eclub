import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const MAIN_HOST = "www.eclub.co.id";

// Sakelar darurat (22 Des 2026): nameserver eclub.co.id di Rumahweb tidak menjawab, jadi pengalihan
// dimatikan supaya member bisa memakai eclub-five.vercel.app. Kembalikan ke true setelah domain pulih.
const REDIRECT_TO_MAIN: boolean = false;

export async function middleware(request: NextRequest) {
  // Alamat produksi *.vercel.app (mis. eclub-five.vercel.app) dialihkan permanen
  // ke www.eclub.co.id supaya pengguna hanya melihat alamat resmi (notifikasi,
  // unduhan, ikon layar utama). Preview PR (VERCEL_ENV=preview) tetap jalan.
  // /api, sw.js, manifest & ikon tidak lewat middleware (lihat matcher), jadi
  // webhook/cron dan service worker lama tetap aman.
  const host = (request.headers.get("host") ?? "").toLowerCase();
  if (REDIRECT_TO_MAIN && process.env.VERCEL_ENV === "production" && host.endsWith(".vercel.app")) {
    const url = request.nextUrl.clone();
    url.protocol = "https:";
    url.host = MAIN_HOST;
    url.port = "";
    return NextResponse.redirect(url, 308);
  }
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|icons/|sw.js|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
