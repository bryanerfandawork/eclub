import "server-only";
import { createAdminClient } from "./supabase/admin";
import { getSettings, googleDriveClientId } from "./plans";

/**
 * Google Drive milik EClub untuk menyimpan bukti member (SQL 080).
 * File dikirim langsung dari HP member ke Google (server hanya membuat "link unggah"),
 * lalu EClub membuka aksesnya: siapa saja yang memiliki link bisa melihat.
 * Token disimpan di tabel drive_eclub (hanya service role).
 */

const API = "https://www.googleapis.com";
export const ECLUB_ROOT = "EClub - Bukti Member";
export const DRIVE_SCOPES = "https://www.googleapis.com/auth/drive.file openid email";

let cached: { token: string; until: number } | null = null;

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";
/** Alamat kembali setelah izin Google (tambahkan di Google Cloud > OAuth client > Authorized redirect URIs). */
export const driveRedirectUri = () => `${SITE.replace(/\/$/, "")}/api/admin/drive-eclub/callback`;

export const driveSecret = () => String(process.env.GOOGLE_CLIENT_SECRET ?? "").trim();

/** Status sambungan (untuk Admin). */
export async function driveEclubStatus() {
  const admin = createAdminClient();
  if (!admin) return { ready: false, email: null as string | null, secret: !!driveSecret(), table: false };
  const { data, error } = await admin.from("drive_eclub").select("email, refresh_token, connected_at").eq("id", 1).maybeSingle();
  return { ready: !!data?.refresh_token && !!driveSecret(), email: (data?.email as string | null) ?? null, secret: !!driveSecret(), table: !error, connectedAt: (data?.connected_at as string | null) ?? null };
}

/** Access token Drive EClub (diperbarui otomatis). null = belum dihubungkan. */
export async function eclubToken(): Promise<string | null> {
  if (cached && cached.until > Date.now() + 60_000) return cached.token;
  const admin = createAdminClient();
  const secret = driveSecret();
  if (!admin || !secret) return null;
  const [{ data }, settings] = await Promise.all([admin.from("drive_eclub").select("refresh_token").eq("id", 1).maybeSingle(), getSettings()]);
  const clientId = googleDriveClientId(settings);
  const refresh = data?.refresh_token as string | undefined;
  if (!refresh || !clientId) return null;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: secret, refresh_token: refresh, grant_type: "refresh_token" }),
    cache: "no-store",
  }).catch(() => null);
  if (!r?.ok) {
    console.error("[drive-eclub] refresh gagal", r?.status, await r?.text().catch(() => ""));
    return null;
  }
  const j = (await r.json()) as { access_token: string; expires_in?: number };
  cached = { token: j.access_token, until: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return cached.token;
}

async function g(path: string, t: string, init: RequestInit = {}) {
  return fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${t}`, ...(init.headers ?? {}) }, cache: "no-store" });
}

const q = (v: string) => v.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
export const cleanName = (v: string) => v.replace(/[\\/:*?"<>|\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Tanpa nama";

/** Folder EClub - Bukti Member > a > b (dibuat bila belum ada, dicatat di drive_eclub_folders). */
export async function eclubFolder(t: string, path: string[]): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const names = [ECLUB_ROOT, ...path.map(cleanName)].slice(0, 5);
  let parent: string | null = null;
  for (let i = 0; i < names.length; i++) {
    const key = names.slice(0, i + 1).join("/");
    const { data: hit } = await admin.from("drive_eclub_folders").select("folder_id").eq("path", key).maybeSingle();
    if (hit?.folder_id) {
      parent = hit.folder_id as string;
      continue;
    }
    const where = `name='${q(names[i])}' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${parent ?? "root"}' in parents`;
    const f = await g(`/drive/v3/files?q=${encodeURIComponent(where)}&fields=files(id)&pageSize=1`, t);
    let id: string | null = f.ok ? (((await f.json()).files?.[0]?.id as string | undefined) ?? null) : null;
    if (!id) {
      const c = await g("/drive/v3/files?fields=id", t, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: names[i], mimeType: "application/vnd.google-apps.folder", folderColorRgb: "#8B2220", ...(parent ? { parents: [parent] } : {}) }),
      });
      id = c.ok ? ((await c.json()).id as string) : null;
    }
    if (!id) return parent;
    await admin.from("drive_eclub_folders").upsert({ path: key, folder_id: id });
    parent = id;
  }
  return parent;
}

/** Buat sesi upload bertahap. HP mengirim file langsung ke `uploadUrl` (tanpa token). */
export async function startUpload(t: string, meta: { name: string; parents?: string[]; description?: string; appProperties: Record<string, string> }, type: string, size: number, origin: string) {
  const r = await g("/upload/drive/v3/files?uploadType=resumable&fields=id", t, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": type, "X-Upload-Content-Length": String(size), Origin: origin },
    body: JSON.stringify(meta),
  });
  if (!r.ok) {
    console.error("[drive-eclub] sesi upload gagal", r.status, await r.text().catch(() => ""));
    return null;
  }
  return r.headers.get("Location");
}

export type EFile = { id: string; name?: string; mimeType?: string; size?: string; webViewLink?: string; appProperties?: Record<string, string> };

/** Cari file yang baru diupload lewat kode unggahnya. */
export async function findUpload(t: string, code: string): Promise<EFile | null> {
  const where = `appProperties has { key='eclubUpload' and value='${q(code)}' } and trashed=false`;
  const r = await g(`/drive/v3/files?q=${encodeURIComponent(where)}&fields=files(id,name,mimeType,size,webViewLink,appProperties)&pageSize=1`, t);
  return r.ok ? (((await r.json()).files?.[0] as EFile | undefined) ?? null) : null;
}

/** Buka akses: siapa saja yang memiliki link bisa melihat. Dicek ulang. */
export async function shareAnyone(t: string, id: string): Promise<boolean> {
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((ok) => setTimeout(ok, 600 * i));
    const r = await g(`/drive/v3/files/${id}/permissions?fields=id`, t, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "reader", type: "anyone", allowFileDiscovery: false }),
    });
    if (!r.ok) {
      console.error("[drive-eclub] share gagal", r.status, await r.text().catch(() => ""));
      continue;
    }
    const v = await g(`/drive/v3/files/${id}?fields=permissions(type)`, t);
    const perms = v.ok ? ((await v.json()).permissions as { type: string }[] | undefined) : undefined;
    if (!perms || perms.some((p) => p.type === "anyone")) return true;
  }
  return false;
}

export async function deleteFile(t: string, id: string): Promise<boolean> {
  const r = await g(`/drive/v3/files/${id}`, t, { method: "DELETE" });
  return r.ok || r.status === 404;
}

/** Sisa kuota Drive EClub (byte). */
export async function quota(t: string): Promise<{ used: number; limit: number | null } | null> {
  const r = await g("/drive/v3/about?fields=storageQuota", t);
  if (!r.ok) return null;
  const s = (await r.json()).storageQuota as { usage?: string; limit?: string };
  return { used: Number(s.usage ?? 0), limit: s.limit ? Number(s.limit) : null };
}

/** Isi file (untuk backup bila API key belum diisi; hanya file kecil). */
export async function download(t: string, id: string) {
  return g(`/drive/v3/files/${id}?alt=media`, t);
}
