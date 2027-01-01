import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/** Unduh bahan milik sendiri. Kepemilikan diperiksa di database, lalu dibuatkan tautan yang berlaku 2 menit. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const back = NextResponse.redirect(new URL("/bahan", req.url));
  if (isDemoMode) return back;
  const { data, error } = await (await createClient()).rpc("digital_file", { p_item: (await params).id });
  const f = data as { path: string; name: string } | null;
  const admin = createAdminClient();
  if (error || !f || !admin) return back;
  const { data: url } = await admin.storage.from("bahan").createSignedUrl(f.path, 120, { download: f.name });
  return url ? NextResponse.redirect(url.signedUrl, { headers: { "Cache-Control": "no-store" } }) : back;
}
