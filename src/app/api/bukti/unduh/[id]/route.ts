import { NextResponse } from "next/server";
import { getMe } from "@/lib/me";
import { createAdminClient } from "@/lib/supabase/admin";
import { accessibleProofs } from "@/lib/proof-access";
import { download, eclubToken } from "@/lib/drive-eclub";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Cadangan untuk backup bila Google API key belum diisi: isi file dari Drive EClub lewat server.
 * Hanya file kecil (batas Vercel), file besar butuh API key (Admin > Paket).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  const admin = createAdminClient();
  const t = await eclubToken();
  if (!admin || !t) return NextResponse.json({ error: "Belum siap." }, { status: 503 });
  const [row] = await accessibleProofs(admin, user.id, { ids: [id] });
  if (!row) return NextResponse.json({ error: "Bukti tidak ditemukan." }, { status: 404 });
  if ((row.size ?? 0) > 4 * 1024 * 1024) return NextResponse.json({ error: "File besar: minta admin mengisi Google API key di Admin > Paket." }, { status: 413 });
  const r = await download(t, row.drive_id);
  if (!r.ok || !r.body) return NextResponse.json({ error: "Gagal mengambil file." }, { status: 502 });
  return new Response(r.body, { headers: { "Content-Type": row.mime ?? "application/octet-stream", "Cache-Control": "no-store" } });
}
