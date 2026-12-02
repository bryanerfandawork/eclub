import { NextResponse, type NextRequest } from "next/server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/** Mulai masuk/daftar dengan Google: arahkan ke halaman pilih akun Google, lalu kembali ke /auth/callback. */
export async function GET(request: NextRequest) {
  const { origin } = new URL(request.url);
  if (isDemoMode) return NextResponse.redirect(`${origin}/masuk`);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?via=google`,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) return NextResponse.redirect(`${origin}/masuk?error=google`);
  return NextResponse.redirect(data.url);
}
