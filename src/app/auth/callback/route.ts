import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    const next = searchParams.get("next") ?? "";
    if (!error) {
      if (next.startsWith("/") && !next.startsWith("//")) return NextResponse.redirect(`${origin}${next}`);
      // Baru verifikasi email: tampilkan "akun sudah aktif" di Langkah 1.
      // Gmail Android membuka tautan di jendela Chrome kecil (Custom Tab) dengan referrer android-app://.
      const fromApp = (request.headers.get("referer") ?? "").startsWith("android-app://");
      return NextResponse.redirect(`${origin}/lengkapi?verified=1${fromApp ? "&app=1" : ""}`);
    }
    // Kode ada tetapi sesi gagal dibuat: biasanya tautan dibuka di browser/perangkat lain
    // dari tempat mendaftar. Email sudah terverifikasi oleh Supabase, jadi cukup masuk.
    if (!next) return NextResponse.redirect(`${origin}/masuk?info=terverifikasi`);
  }
  return NextResponse.redirect(`${origin}/masuk?error=konfirmasi`);
}
