import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAccount, getSettings, googleDriveClientId } from "@/lib/plans";
import { DRIVE_SCOPES, driveRedirectUri as redirectUri, driveSecret } from "@/lib/drive-eclub";

export const dynamic = "force-dynamic";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";

/** Super Admin: hubungkan akun Google Drive EClub (sekali saja). */
export async function GET() {
  const account = await getAccount();
  if (account.role !== "super_admin") return NextResponse.redirect(`${SITE}/admin/paket?pesan=${encodeURIComponent("Khusus Super Admin.")}`);
  const clientId = googleDriveClientId(await getSettings());
  if (!clientId || !driveSecret()) return NextResponse.redirect(`${SITE}/admin/paket?pesan=${encodeURIComponent("Isi Google Client ID (Admin > Paket) dan GOOGLE_CLIENT_SECRET (Vercel) dulu.")}#drive-eclub`);
  const state = crypto.randomUUID();
  (await cookies()).set("eclub_drive_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri(), response_type: "code", scope: DRIVE_SCOPES, access_type: "offline", prompt: "consent", include_granted_scopes: "true", state }).toString();
  return NextResponse.redirect(u.toString());
}
