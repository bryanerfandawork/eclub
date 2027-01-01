import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** Foto mimpi. Hanya pemiliknya (RLS). Alamatnya memuat versi foto, jadi cukup diunduh sekali per HP. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const no = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (isDemoMode || !/^[0-9a-f-]{36}$/i.test(id)) return no();
  const db = await createClient();
  const { data } = await db.from("dream_photos").select("mime, data").eq("dream_id", id).maybeSingle();
  if (!data) return no();
  return new Response(new Uint8Array(Buffer.from(data.data as string, "base64")), {
    headers: { "Content-Type": data.mime as string, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
