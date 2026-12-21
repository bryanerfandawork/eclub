import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSettings, googleDriveClientId, getLimit } from "@/lib/plans";
import { getMe } from "@/lib/me";
import { backupRedirectUri, driveSecret } from "@/lib/backup-auto";

export const dynamic = "force-dynamic";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";
const back = (msg: string) => NextResponse.redirect(`${SITE}/backup?pesan=${encodeURIComponent(msg)}#otomatis`);

/** Auto backup (Plus/Pro AI): minta izin Google Drive sekali, supaya EClub bisa backup saat Anda tidur. */
export async function GET() {
  const { user } = await getMe();
  if (!user) return NextResponse.redirect(`${SITE}/masuk?next=/backup`);
  if ((await getLimit("backup_auto")) === 0) return back("Backup otomatis khusus Plus & Pro AI. Backup manual tetap gratis.");
  const clientId = googleDriveClientId(await getSettings());
  if (!clientId || !driveSecret()) return back("Backup otomatis belum disiapkan admin. Backup manual tetap bisa.");
  const state = crypto.randomUUID();
  (await cookies()).set("eclub_backup_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({ client_id: clientId, redirect_uri: backupRedirectUri(), response_type: "code", scope: "https://www.googleapis.com/auth/drive.file openid email", access_type: "offline", prompt: "consent", include_granted_scopes: "true", state }).toString();
  return NextResponse.redirect(u.toString());
}
