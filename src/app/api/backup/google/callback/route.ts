import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSettings, googleDriveClientId } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMe } from "@/lib/me";
import { backupRedirectUri, driveSecret } from "@/lib/backup-auto";

export const dynamic = "force-dynamic";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";
const back = (msg: string) => NextResponse.redirect(`${SITE}/backup?pesan=${encodeURIComponent(msg)}#otomatis`);

/** Google mengembalikan kode izin: simpan refresh token member (hanya server, SQL 108). */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const jar = await cookies();
  const state = jar.get("eclub_backup_state")?.value;
  jar.delete("eclub_backup_state");
  const { user } = await getMe();
  if (!user) return NextResponse.redirect(`${SITE}/masuk?next=/backup`);
  if (sp.get("error")) return back("Izin Google dibatalkan.");
  if (!state || sp.get("state") !== state || !sp.get("code")) return back("Sesi kedaluwarsa. Tekan Hubungkan lagi.");
  const clientId = googleDriveClientId(await getSettings());
  const admin = createAdminClient();
  if (!clientId || !admin) return back("Pengaturan belum lengkap.");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: sp.get("code")!, client_id: clientId, client_secret: driveSecret(), redirect_uri: backupRedirectUri(), grant_type: "authorization_code" }),
    cache: "no-store",
  });
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; error?: string };
  if (!r.ok || !j.refresh_token) return back(`Gagal menghubungkan Google (${j.error ?? r.status}). Coba lagi.`);
  const info = (await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${j.access_token}` }, cache: "no-store" })
    .then((x) => (x.ok ? x.json() : {}))
    .catch(() => ({}))) as { email?: string };
  const { error } = await admin.from("backup_tokens").upsert({ user_id: user.id, refresh_token: j.refresh_token, email: info.email ?? null, connected_at: new Date().toISOString() });
  if (error) return back("Tabel backup belum ada. Minta admin menjalankan SQL 108.");
  return back(`Google Drive terhubung${info.email ? `: ${info.email}` : ""}. Pilih jadwal backup otomatis di bawah.`);
}
