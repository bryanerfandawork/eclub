import { NextResponse } from "next/server";
import { getMe } from "@/lib/me";
import { createAdminClient } from "@/lib/supabase/admin";
import { eclubToken, findUpload, shareAnyone } from "@/lib/drive-eclub";

export const dynamic = "force-dynamic";

/** Setelah HP selesai mengirim file: buka akses "siapa saja yang memiliki link", catat, kirim link. */
export async function POST(req: Request) {
  const { user } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  const { code } = (await req.json().catch(() => ({}))) as { code?: string };
  if (!code || !/^[a-f0-9]{32}$/.test(code)) return NextResponse.json({ error: "Kode upload tidak valid." }, { status: 400 });
  const t = await eclubToken();
  const admin = createAdminClient();
  if (!t || !admin) return NextResponse.json({ error: "Drive EClub belum siap. Hubungi admin." }, { status: 503 });

  // Google kadang butuh sesaat sampai file bisa dicari.
  let f = null;
  for (let i = 0; i < 4 && !f; i++) {
    if (i) await new Promise((ok) => setTimeout(ok, 700 * i));
    f = await findUpload(t, code);
  }
  if (!f || f.appProperties?.eclubUser !== user.id) return NextResponse.json({ error: "File belum sampai di Drive. Coba upload lagi." }, { status: 404 });
  if (!(await shareAnyone(t, f.id))) return NextResponse.json({ error: "Gagal membuka akses file. Coba lagi." }, { status: 502 });

  const url = f.webViewLink ?? `https://drive.google.com/file/d/${f.id}/view`;
  await admin.from("proof_files").upsert({ drive_id: f.id, url, owner_id: user.id, name: f.name ?? null, mime: f.mimeType ?? null, size: f.size ? Number(f.size) : null }, { onConflict: "drive_id" });
  return NextResponse.json({ url });
}
