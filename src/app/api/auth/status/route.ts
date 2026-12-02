import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Dipakai halaman "cek email": apakah browser ini sudah login (email sudah diverifikasi di tab lain)? */
export async function GET() {
  if (isDemoMode) return NextResponse.json({ signedIn: false });
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return NextResponse.json({ signedIn: !!data.user }, { headers: { "Cache-Control": "no-store" } });
}
