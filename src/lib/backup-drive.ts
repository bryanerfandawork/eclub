/**
 * Google Drive untuk Backup & Restore (SQL 108). Dipakai di HP (token dari tombol Google)
 * dan di server (auto backup, token dari izin offline member). Izin: drive.file saja,
 * jadi EClub hanya melihat file yang dibuat EClub sendiri.
 */
import { BACKUP_ROOT, RESTORE_FILE } from "./backup-spec";

const API = "https://www.googleapis.com";
const NOTE = "Backup otomatis dari EClub (eclub.co.id). Folder ini milik Anda; hanya Anda yang bisa membukanya kecuali Anda membagikannya.";

export class DriveError extends Error {
  constructor(
    msg: string,
    public status = 0,
  ) {
    super(msg);
  }
}

async function g(t: string, path: string, init: RequestInit = {}) {
  const r = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${t}`, ...(init.headers ?? {}) }, cache: "no-store" });
  if (r.status === 401) throw new DriveError("Sesi Google habis. Tekan tombolnya lagi.", 401);
  if (r.status === 403) {
    const j = (await r.clone().json().catch(() => null)) as { error?: { errors?: { reason?: string }[] } } | null;
    const reason = j?.error?.errors?.[0]?.reason ?? "";
    if (reason === "storageQuotaExceeded") throw new DriveError("Google Drive Anda penuh. Kosongkan sedikit ruang lalu coba lagi.", 403);
  }
  return r;
}

const q = (v: string) => v.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
export const cleanDriveName = (v: string) => v.replace(/[\\/:*?"<>|\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 100) || "Tanpa nama";

async function findFolder(t: string, name: string, parent: string) {
  const where = `name='${q(name)}' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${parent}' in parents`;
  const r = await g(t, `/drive/v3/files?q=${encodeURIComponent(where)}&fields=files(id)&pageSize=1`);
  return r.ok ? ((((await r.json()) as { files?: { id: string }[] }).files?.[0]?.id as string | undefined) ?? null) : null;
}

async function makeFolder(t: string, name: string, parent: string | null) {
  const r = await g(t, "/drive/v3/files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder", description: NOTE, folderColorRgb: "#8B2220", ...(parent ? { parents: [parent] } : {}) }),
  });
  if (!r.ok) throw new DriveError("Gagal membuat folder di Google Drive Anda.", r.status);
  return ((await r.json()) as { id: string }).id;
}

export const folderUrl = (id: string) => `https://drive.google.com/drive/folders/${id}`;

/** Folder "EClub Backup" > a > b (dibuat bila belum ada). Hasil: id folder terdalam. */
export async function ensureBackupPath(t: string, path: string[]): Promise<string> {
  let id = (await findFolder(t, BACKUP_ROOT, "root")) ?? (await makeFolder(t, BACKUP_ROOT, null));
  for (const n of path.map(cleanDriveName)) id = (await findFolder(t, n, id)) ?? (await makeFolder(t, n, id));
  return id;
}

/** Folder baru di dalam folder lain (selalu baru, untuk satu kali backup). */
export const newFolder = (t: string, name: string, parent: string) => makeFolder(t, cleanDriveName(name), parent);

/** Unggah satu file (kecil sekali kirim, besar bertahap). Hasil: id + link. */
export async function uploadFile(t: string, name: string, data: Blob | ArrayBuffer | Uint8Array | string, mime: string, parent: string, description = NOTE): Promise<{ id: string; url: string }> {
  const blob = data instanceof Blob ? data : new Blob([data as BlobPart], { type: mime });
  const meta = { name: cleanDriveName(name), parents: [parent], description };
  let r: Response;
  if (blob.size <= 5 * 1024 * 1024) {
    const b = "eclub" + Math.random().toString(36).slice(2);
    const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`, blob, `\r\n--${b}--`]);
    r = await g(t, "/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink", { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${b}` }, body });
  } else {
    const start = await g(t, "/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": mime, "X-Upload-Content-Length": String(blob.size) },
      body: JSON.stringify(meta),
    });
    const loc = start.ok ? start.headers.get("Location") : null;
    if (!loc) throw new DriveError("Gagal mengunggah ke Google Drive Anda.", start.status);
    r = await fetch(loc, { method: "PUT", headers: { "Content-Type": mime }, body: blob });
  }
  if (!r.ok) throw new DriveError(r.status === 403 ? "Google Drive Anda menolak (mungkin penuh)." : "Gagal mengunggah ke Google Drive Anda.", r.status);
  const j = (await r.json()) as { id: string; webViewLink?: string };
  return { id: j.id, url: j.webViewLink ?? `https://drive.google.com/file/d/${j.id}/view` };
}

export type FoundBackup = { fileId: string; folderId: string | null; folderName: string; createdAt: string; size: number };

/** Semua file pemulihan (data-eclub.json) yang pernah dibuat EClub di Drive member, terbaru dulu. */
export async function listBackups(t: string): Promise<FoundBackup[]> {
  const where = `name='${RESTORE_FILE}' and trashed=false`;
  const r = await g(t, `/drive/v3/files?q=${encodeURIComponent(where)}&fields=files(id,parents,createdTime,size)&orderBy=createdTime desc&pageSize=50`);
  if (!r.ok) throw new DriveError("Gagal membaca daftar backup di Drive Anda.", r.status);
  const files = ((await r.json()) as { files?: { id: string; parents?: string[]; createdTime: string; size?: string }[] }).files ?? [];
  const out: FoundBackup[] = [];
  for (const f of files) {
    // File ada di "<backup>/Sistem (…)": nama folder backup = induk dari folder Sistem.
    let folderId: string | null = null;
    let folderName = "";
    const sys = f.parents?.[0];
    if (sys) {
      const p = await g(t, `/drive/v3/files/${sys}?fields=parents`);
      const up = p.ok ? ((await p.json()) as { parents?: string[] }).parents?.[0] : undefined;
      if (up) {
        const n = await g(t, `/drive/v3/files/${up}?fields=name,trashed`);
        const nj = n.ok ? ((await n.json()) as { name?: string; trashed?: boolean }) : null;
        if (nj?.trashed) continue;
        folderId = up;
        folderName = nj?.name ?? "";
      }
    }
    out.push({ fileId: f.id, folderId, folderName, createdAt: f.createdTime, size: Number(f.size ?? 0) });
  }
  return out;
}

/** Isi file teks (file pemulihan). */
export async function downloadText(t: string, id: string): Promise<string> {
  const r = await g(t, `/drive/v3/files/${id}?alt=media`);
  if (!r.ok) throw new DriveError("Gagal mengambil file backup dari Drive Anda.", r.status);
  return r.text();
}
