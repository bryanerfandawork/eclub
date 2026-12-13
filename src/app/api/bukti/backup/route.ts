import { NextResponse } from "next/server";
import { getMe } from "@/lib/me";
import { createAdminClient } from "@/lib/supabase/admin";
import { accessibleProofs } from "@/lib/proof-access";

export const dynamic = "force-dynamic";

/** Tandai satu bukti sudah tersalin ke Drive pribadi (link file + link folder backup). */
export async function POST(req: Request) {
  const { user } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Belum siap." }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: string; url?: string; folder?: string };
  const ok = (v?: string) => !!v && /^https:\/\/(drive|docs)\.google\.com\/\S+$/.test(v) && v.length <= 500;
  if (!b.id || !ok(b.url) || (b.folder && !ok(b.folder))) return NextResponse.json({ error: "Data backup tidak valid." }, { status: 400 });
  const [row] = await accessibleProofs(admin, user.id, { ids: [b.id] });
  if (!row) return NextResponse.json({ error: "Bukti tidak ditemukan." }, { status: 404 });
  await admin.from("proof_files").update({ backed_up_at: new Date().toISOString(), backed_up_by: user.id, backup_url: b.url, backup_folder_url: b.folder ?? null }).eq("id", row.id);
  return NextResponse.json({ ok: true });
}
