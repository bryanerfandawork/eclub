import { NextResponse } from "next/server";
import { getLimit, getSettings, googleDriveClientId } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { getMe } from "@/lib/me";

export const dynamic = "force-dynamic";

/** Tombol "Upload bukti": apakah member ini boleh upload (Admin > Paket) + Client ID Google (hanya untuk membuka akses bukti lama di Drive). */
export async function GET() {
  if (isDemoMode) return NextResponse.json({ clientId: null, allowed: false });
  const { user } = await getMe();
  if (!user) return NextResponse.json({ clientId: null, allowed: false }, { status: 401 });
  const [settings, limit] = await Promise.all([getSettings(), getLimit("drive_upload")]);
  return NextResponse.json({ clientId: googleDriveClientId(settings), allowed: limit !== 0 }, { headers: { "Cache-Control": "no-store" } });
}
