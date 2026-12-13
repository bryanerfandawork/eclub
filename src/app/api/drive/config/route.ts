import { NextResponse } from "next/server";
import { getLimit, getSettings, googleDriveClientId } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { getMe } from "@/lib/me";
import { driveEclubStatus } from "@/lib/drive-eclub";

export const dynamic = "force-dynamic";

/**
 * Tombol "Upload bukti": boleh upload? (Admin > Paket), Drive EClub sudah terhubung? (SQL 080),
 * Client ID Google (backup ke Drive pribadi / cara lama), API key publik (unduh file untuk backup).
 */
export async function GET() {
  if (isDemoMode) return NextResponse.json({ clientId: null, allowed: false, eclub: false, apiKey: null });
  const { user } = await getMe();
  if (!user) return NextResponse.json({ clientId: null, allowed: false, eclub: false, apiKey: null }, { status: 401 });
  const [settings, limit, st] = await Promise.all([getSettings(), getLimit("drive_upload"), driveEclubStatus()]);
  const key = String(settings.google_api_key ?? "").trim();
  return NextResponse.json({ clientId: googleDriveClientId(settings), allowed: limit !== 0, eclub: st.ready, apiKey: /^AIza[\w-]{30,}$/.test(key) ? key : null }, { headers: { "Cache-Control": "no-store" } });
}
