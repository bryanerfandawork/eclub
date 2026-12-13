import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAccount, getSettings, googleDriveClientId } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { driveRedirectUri as redirectUri, driveSecret } from "@/lib/drive-eclub";
import { getMe } from "@/lib/me";

export const dynamic = "force-dynamic";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";
const back = (msg: string) => NextResponse.redirect(`${SITE}/admin/paket?pesan=${encodeURIComponent(msg)}#drive-eclub`);

/** Google mengembalikan kode izin: tukar dengan refresh token, simpan di drive_eclub (hanya server). */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const jar = await cookies();
  const state = jar.get("eclub_drive_state")?.value;
  jar.delete("eclub_drive_state");
  const account = await getAccount();
  if (account.role !== "super_admin") return back("Khusus Super Admin.");
  if (sp.get("error")) return back("Izin Google dibatalkan.");
  if (!state || sp.get("state") !== state || !sp.get("code")) return back("Sesi kedaluwarsa. Tekan Hubungkan lagi.");
  const clientId = googleDriveClientId(await getSettings());
  const admin = createAdminClient();
  if (!clientId || !admin) return back("Pengaturan belum lengkap.");

  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: sp.get("code")!, client_id: clientId, client_secret: driveSecret(), redirect_uri: redirectUri(), grant_type: "authorization_code" }),
    cache: "no-store",
  });
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; error?: string };
  if (!r.ok || !j.refresh_token) return back(`Gagal menghubungkan (${j.error ?? r.status}). Pastikan redirect URI sudah ditambahkan di Google Cloud.`);
  const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${j.access_token}` }, cache: "no-store" })
    .then((x) => (x.ok ? x.json() : {}))
    .catch(() => ({}));
  const { error } = await admin.from("drive_eclub").upsert({ id: 1, email: (info as { email?: string }).email ?? null, refresh_token: j.refresh_token, connected_at: new Date().toISOString(), connected_by: (await getMe()).user?.id ?? null });
  if (error) return back("Tabel drive_eclub belum ada. Jalankan SQL 080 dulu.");
  return back(`Drive EClub terhubung: ${(info as { email?: string }).email ?? "akun Google"}.`);
}
