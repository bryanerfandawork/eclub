"use client";

/**
 * Upload bukti ke Google Drive milik member sendiri (bukan Drive EClub).
 * Izin yang diminta hanya "drive.file": EClub hanya bisa melihat file yang diupload lewat EClub,
 * tidak bisa membaca file lain di Drive member. EClub menyimpan link-nya saja.
 */

export type DriveConfig = { clientId: string | null; allowed: boolean; eclub?: boolean; apiKey?: string | null };

const SCOPE = "https://www.googleapis.com/auth/drive.file";
/** Folder induk bermerek di Drive member: EClub > Bukti Tugas / Bukti Keuangan / Bukti Lainnya. */
const ROOT = "EClub";
const LEGACY = "EClub Bukti"; // nama folder lama (sebelum 11 Des 2026): diganti nama jadi "EClub"
const FOLDERS_KEY = "eclub_drive_folders";
const BRAND_NOTE = "Dibuat otomatis oleh EClub (eclub.co.id) - Personal Growth Companion. Isinya bukti yang Anda upload dari aplikasi EClub. Anda pemiliknya; siapa pun yang punya link bisa melihat (tidak bisa mengubah).";
const PUBLIC_KEY = "eclub_drive_public"; // id folder EClub yang sudah dibuka untuk "siapa pun yang punya link"
/** Folder bawaan. Tambahan per aktivitas dibuat otomatis, mis. ["Bukti Tugas", "Toko Ridha"]. */
export const DRIVE_FOLDER = { tugas: "Bukti Tugas", keuangan: "Bukti Keuangan", lain: "Bukti Lainnya" } as const;

let configP: Promise<DriveConfig> | null = null;
/** Dibaca sekali per halaman. */
export function driveConfig(): Promise<DriveConfig> {
  configP ??= fetch("/api/drive/config", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { clientId: null, allowed: false }))
    .catch(() => ({ clientId: null, allowed: false }));
  return configP;
}

/* ---------- Foto nota terakhir (dari tombol kamera Asisten Catat), supaya bisa ikut disimpan ke Drive ---------- */
let lastReceipt: { f: File; at: number } | null = null;
export const setLastReceipt = (f: File | null) => {
  lastReceipt = f ? { f, at: Date.now() } : null;
};
/** Hanya foto yang baru saja diambil (15 menit), supaya tidak salah menempel foto lama. */
export const getLastReceipt = () => (lastReceipt && Date.now() - lastReceipt.at < 15 * 60_000 ? lastReceipt.f : null);

/* ---------- Login Google (Google Identity Services, token di memori saja) ---------- */
type TokenResp = { access_token?: string; expires_in?: number; error?: string };
type TokenClient = { requestAccessToken: (o?: { prompt?: string }) => void; callback: (r: TokenResp) => void };
type GIS = { accounts: { oauth2: { initTokenClient: (o: { client_id: string; scope: string; callback: (r: TokenResp) => void; error_callback?: (e: { type?: string }) => void }) => TokenClient } } };

let scriptP: Promise<void> | null = null;
export function loadGis(): Promise<void> {
  scriptP ??= new Promise((ok, fail) => {
    if ((window as unknown as { google?: GIS }).google?.accounts?.oauth2) return ok();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => {
      scriptP = null;
      fail(new Error("Gagal memuat Google. Cek internet lalu coba lagi."));
    };
    document.head.appendChild(s);
  });
  return scriptP;
}

let token: { value: string; until: number } | null = null;
let client: { id: string; c: TokenClient } | null = null;
let pending: { ok: (t: string) => void; fail: (e: Error) => void } | null = null;

export const hasToken = () => !!token && token.until > Date.now() + 60_000;

/**
 * Minta izin Drive. HARUS dipanggil langsung dari tombol yang ditekan (bukan setelah menunggu),
 * supaya jendela Google tidak diblokir browser. Panggil loadGis() lebih dulu saat halaman dibuka.
 */
export function requestToken(clientId: string): Promise<string> {
  if (hasToken()) return Promise.resolve(token!.value);
  const google = (window as unknown as { google?: GIS }).google;
  if (!google?.accounts?.oauth2) return Promise.reject(new Error("Google belum siap. Tunggu sebentar lalu tekan lagi."));
  if (!client || client.id !== clientId) {
    client = {
      id: clientId,
      c: google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        callback: (r) => {
          const p = pending;
          pending = null;
          if (r.access_token) {
            token = { value: r.access_token, until: Date.now() + (r.expires_in ?? 3600) * 1000 };
            p?.ok(r.access_token);
          } else p?.fail(new Error(r.error === "access_denied" ? "Izin Google Drive tidak diberikan." : "Gagal masuk ke Google. Coba lagi."));
        },
        error_callback: (e) => {
          const p = pending;
          pending = null;
          p?.fail(new Error(e?.type === "popup_closed" ? "Jendela Google ditutup sebelum selesai." : e?.type === "popup_failed_to_open" ? "Jendela Google diblokir. Izinkan pop-up lalu coba lagi." : "Gagal masuk ke Google. Coba lagi."));
        },
      }),
    };
  }
  return new Promise((ok, fail) => {
    pending = { ok, fail };
    client!.c.requestAccessToken({ prompt: "" });
  });
}

/* ---------- Upload ---------- */
async function api(path: string, t: string, init: RequestInit = {}) {
  const r = await fetch(`https://www.googleapis.com${path}`, { ...init, headers: { Authorization: `Bearer ${t}`, ...(init.headers ?? {}) } });
  if (r.status === 401) token = null;
  return r;
}

const q = (v: string) => v.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
const cleanName = (v: string) => v.replace(/[\\/:*?"<>|\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Tanpa nama";

function folderCache(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(FOLDERS_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

async function alive(t: string, id: string) {
  const r = await api(`/drive/v3/files/${id}?fields=id,trashed`, t);
  return r.ok && !(await r.json()).trashed;
}

async function findFolder(t: string, name: string, parent: string | null) {
  const where = `name='${q(name)}' and mimeType='application/vnd.google-apps.folder' and trashed=false${parent ? ` and '${parent}' in parents` : ""}`;
  const r = await api(`/drive/v3/files?q=${encodeURIComponent(where)}&fields=files(id)&pageSize=1`, t);
  return r.ok ? (((await r.json()).files?.[0]?.id as string | undefined) ?? null) : null;
}

async function makeFolder(t: string, name: string, parent: string | null) {
  const r = await api("/drive/v3/files?fields=id", t, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // Warna folder merah marun EClub (Drive memakai warna terdekat dari palet-nya).
    body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder", description: BRAND_NOTE, folderColorRgb: "#8B2220", ...(parent ? { parents: [parent] } : {}) }),
  });
  return r.ok ? ((await r.json()).id as string) : null;
}

/** Folder "EClub" di Drive member (folder lama "EClub Bukti" diganti nama). */
async function rootId(t: string): Promise<string | null> {
  let id = await findFolder(t, ROOT, "root");
  if (!id) {
    const old = localStorage.getItem("eclub_drive_folder") || (await findFolder(t, LEGACY, "root"));
    if (old && (await alive(t, old))) {
      const r = await api(`/drive/v3/files/${old}?fields=id`, t, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: ROOT, description: BRAND_NOTE, folderColorRgb: "#8B2220" }) });
      if (r.ok) id = old;
    }
  }
  return id ?? (await makeFolder(t, ROOT, null));
}

/** Pastikan folder EClub > a > b ada. Hasil: id folder terdalam (disimpan supaya cepat). */
async function folderPath(t: string, path: string[]): Promise<string | null> {
  const names = path.map(cleanName).slice(0, 3);
  const cache = folderCache();
  const key = [ROOT, ...names].join("/");
  if (cache[key] && (await alive(t, cache[key]))) return cache[key];
  let parent = await rootId(t);
  if (!parent) return null;
  for (const n of names) {
    const next: string | null = (await findFolder(t, n, parent)) ?? (await makeFolder(t, n, parent));
    if (!next) break;
    parent = next;
  }
  cache[key] = parent;
  localStorage.setItem(FOLDERS_KEY, JSON.stringify(cache));
  return parent;
}

/** Foto besar dari HP diperkecil dulu (lebih cepat, hemat kuota). PDF & file lain dikirim apa adanya. */
async function prepare(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.size < 1_200_000 || file.type === "image/gif") return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const out = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85));
  return out && out.size < file.size ? out : file;
}

export const MAX_MB = 100;
const SMALL = 5 * 1024 * 1024;

/** "2026-12-11 14.05" (WIB). */
function stamp() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour === "24" ? "00" : p.hour}.${p.minute}`;
}

/** Kirim file: kecil (<5 MB) sekali kirim; besar (video) lewat upload bertahap. */
async function send(t: string, meta: Record<string, unknown>, blob: Blob) {
  const type = blob.type || "application/octet-stream";
  if (blob.size <= SMALL) {
    const b = "eclub" + Math.random().toString(36).slice(2);
    const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, blob, `\r\n--${b}--`]);
    return api("/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink", t, { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${b}` }, body });
  }
  const start = await api("/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink", t, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": type, "X-Upload-Content-Length": String(blob.size) },
    body: JSON.stringify(meta),
  });
  const loc = start.ok ? start.headers.get("Location") : null;
  if (!loc) return start.ok ? new Response(null, { status: 500 }) : start;
  return fetch(loc, { method: "PUT", headers: { "Content-Type": type }, body: blob });
}

/**
 * Upload ke Drive member: EClub > folder (mis. Bukti Tugas > Toko Ridha).
 * Nama file: "2026-12-11 14.05 - <tempat upload> - <nama file asli>". Hasil: link Drive (siapa pun yang punya link bisa melihat).
 */
export async function uploadToDrive(t: string, file: File, label: string, folder: string[] = [DRIVE_FOLDER.lain]): Promise<{ id: string; url: string; shared: boolean; reason?: string; code?: string }> {
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`File terlalu besar (maks ${MAX_MB} MB).`);
  const blob = await prepare(file);
  const parent = await folderPath(t, folder);
  const ext = blob !== file ? ".jpg" : (file.name.match(/\.\w+$/)?.[0] ?? "");
  const base = file.name && !/^(image|blob)(\.\w+)?$/i.test(file.name) ? file.name.replace(/\.\w+$/, "") : "";
  const name = [stamp(), cleanName(label), base && cleanName(base)].filter(Boolean).join(" - ").slice(0, 150) + ext;
  const meta = { name, description: BRAND_NOTE, ...(parent ? { parents: [parent] } : {}) };
  const r = await send(t, meta, blob);
  if (!r.ok) {
    if (r.status === 403) throw new Error("Google Drive menolak. Pastikan Drive Anda tidak penuh, lalu coba lagi.");
    if (r.status === 401) throw new Error("Sesi Google habis. Tekan upload lagi.");
    throw new Error("Upload gagal. Cek internet lalu coba lagi.");
  }
  const f = (await r.json()) as { id: string; webViewLink?: string };
  // Supaya tim / atasan / pengelola buku bisa membuka buktinya lewat link tanpa minta izin.
  // 1) file ini sendiri, 2) folder "EClub" (semua bukti lama di dalamnya ikut terbuka).
  const s = await shareFile(t, f.id);
  await sharedRoot(t).catch(() => {});
  return { id: f.id, url: f.webViewLink ?? `https://drive.google.com/file/d/${f.id}/view`, shared: s.ok, reason: s.reason, code: s.code };
}

/* ---------- Akses "siapa pun yang punya link bisa melihat" ---------- */
export type ShareResult = { ok: boolean; reason?: string; code?: string };

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Alasan gagal dari Google, diubah ke bahasa sederhana. */
function shareReason(code: string | undefined): string {
  switch (code) {
    case "publishOutNotPermitted":
    case "domainPolicy":
    case "teamDrivesSharingRestrictionNotAllowed":
    case "cannotShareTeamDriveWithNonGoogleAccounts":
      return "Akun Google ini akun kantor/sekolah yang melarang berbagi ke luar. Pakai akun Gmail pribadi, atau minta admin kantor mengizinkan.";
    case "sharingRateLimitExceeded":
    case "rateLimitExceeded":
    case "userRateLimitExceeded":
      return "Google sedang membatasi. Tunggu 1 menit lalu tekan \"Buka akses\" lagi.";
    case "insufficientFilePermissions":
    case "insufficientPermissions":
    case "appNotAuthorizedToFile":
      return "File ini dibuat di luar EClub, jadi EClub tidak boleh mengubah aksesnya. Buka di Drive > Bagikan > \"Siapa saja yang memiliki link\".";
    case "notPublicAfterShare":
      return "Google belum membuka akses file ini. Biasanya karena akun kantor/sekolah. Coba lagi, atau pakai akun Gmail pribadi.";
    case "notFound":
      return "File tidak ditemukan di Drive (mungkin sudah dihapus).";
    default:
      return "Akses belum terbuka. Tekan \"Buka akses\" untuk mencoba lagi.";
  }
}

/** Buka akses lihat untuk siapa pun yang punya link. Dicoba sampai 3 kali (Google kadang menolak sesaat setelah upload). */
export async function shareFile(t: string, id: string): Promise<ShareResult> {
  let code: string | undefined;
  for (let i = 0; i < 3; i++) {
    if (i) await wait(800 * i);
    const r = await api(`/drive/v3/files/${id}/permissions?fields=id&supportsAllDrives=true`, t, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "reader", type: "anyone", allowFileDiscovery: false }),
    }).catch(() => null);
    if (r?.ok) {
      // Cek ulang ke Google: benar-benar sudah "siapa saja yang memiliki link"?
      const v = await isPublic(t, id);
      if (v !== false) return { ok: true };
      code = "notPublicAfterShare";
      continue;
    }
    if (r) {
      const body = (await r.json().catch(() => null)) as { error?: { errors?: { reason?: string }[]; status?: string } } | null;
      code = body?.error?.errors?.[0]?.reason ?? (r.status === 404 ? "notFound" : undefined);
      if (typeof console !== "undefined") console.warn("[EClub Drive] gagal membuka akses", r.status, code);
      // Aturan kantor/sekolah atau file bukan milik EClub: percuma diulang.
      if (r.status === 401 || r.status === 404 || code === "publishOutNotPermitted" || code === "domainPolicy" || code === "insufficientFilePermissions" || code === "appNotAuthorizedToFile") break;
    }
  }
  return { ok: false, reason: shareReason(code), code: code ?? "unknown" };
}

/** true = sudah terbuka untuk siapa saja yang punya link; false = belum; null = tidak bisa dicek. */
export async function isPublic(t: string, id: string): Promise<boolean | null> {
  const r = await api(`/drive/v3/files/${id}?fields=permissions(type,role)&supportsAllDrives=true`, t).catch(() => null);
  if (!r?.ok) return null;
  const j = (await r.json().catch(() => null)) as { permissions?: { type?: string; role?: string }[] } | null;
  if (!j?.permissions) return null;
  return j.permissions.some((p) => p.type === "anyone");
}

/** Ambil id file dari link Drive (…/file/d/<id>/…, ?id=<id>). */
export function driveFileId(url: string): string | null {
  const m = url.match(/\/d\/([\w-]{10,})/) ?? url.match(/[?&]id=([\w-]{10,})/);
  return m?.[1] ?? null;
}

/**
 * Buka akses folder "EClub" (dan folder lama "EClub Bukti" bila masih ada) untuk siapa pun yang punya link.
 * Di Drive, isi folder ikut aksesnya, jadi SEMUA bukti lama di dalamnya ikut bisa dilihat.
 * Folder-nya sendiri tidak pernah dibagikan ke siapa pun (link folder tidak disimpan di EClub).
 * Cukup sekali per perangkat; `force` untuk tombol "Buka akses semua bukti".
 */
export async function sharedRoot(t: string, force = false): Promise<ShareResult> {
  const root = await rootId(t);
  if (!root) return { ok: false, reason: shareReason(undefined) };
  if (!force && localStorage.getItem(PUBLIC_KEY) === root) return { ok: true };
  const res = await shareFile(t, root);
  const legacy = await findFolder(t, LEGACY, "root");
  if (legacy) await shareFile(t, legacy);
  if (res.ok) localStorage.setItem(PUBLIC_KEY, root);
  return res;
}

/** Link bukti yang boleh disimpan: hanya https. */
export const isProofUrl = (v: string) => /^https:\/\/\S+$/.test(v.trim()) && v.trim().length <= 500;

/* ---------- Upload ke Drive EClub (SQL 080): file dari HP langsung ke Google, akses dibuka EClub ---------- */
/**
 * Hasil: link yang bisa dibuka siapa saja (tanpa minta akses), atau null bila Drive EClub belum
 * dihubungkan (pakai cara lama: Drive member sendiri).
 */
export async function uploadEclub(file: File, label: string, folder: string[] = [DRIVE_FOLDER.lain], onProgress?: (pct: number) => void): Promise<string | null> {
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`File terlalu besar (maks ${MAX_MB} MB).`);
  const blob = await prepare(file);
  const type = blob.type || file.type || "application/octet-stream";
  const name = blob !== file ? file.name.replace(/\.\w+$/, "") + ".jpg" : file.name;
  const r = await fetch("/api/bukti/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, type, size: blob.size, label, folder }) }).catch(() => null);
  if (!r) throw new Error("Upload gagal. Cek internet lalu coba lagi.");
  const j = (await r.json().catch(() => ({}))) as { mode?: string; uploadUrl?: string; code?: string; error?: string };
  if (!r.ok) throw new Error(j.error ?? "Upload gagal. Coba lagi.");
  if (j.mode !== "eclub" || !j.uploadUrl || !j.code) return null;

  // Kirim file langsung ke Google (dengan persen progres untuk video).
  await new Promise<void>((ok, fail) => {
    const x = new XMLHttpRequest();
    x.open("PUT", j.uploadUrl!);
    x.setRequestHeader("Content-Type", type);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status >= 200 && x.status < 300 ? ok() : fail(new Error("Upload terputus. Coba lagi.")));
    x.onerror = () => fail(new Error("Upload terputus. Cek internet lalu coba lagi."));
    x.send(blob);
  });

  const d = await fetch("/api/bukti/selesai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: j.code }) }).catch(() => null);
  const dj = (await d?.json().catch(() => ({}))) as { url?: string; error?: string } | undefined;
  if (!d?.ok || !dj?.url) throw new Error(dj?.error ?? "File terkirim, tapi gagal membuka akses. Coba lagi.");
  return dj.url;
}

/* ---------- Backup dari Drive EClub ke Drive pribadi ---------- */
/** Folder "EClub Backup > a > b > c" di Drive pribadi (dibuat bila belum ada). Hasil: id + link folder terdalam. */
export async function backupFolder(t: string, path: string[]): Promise<{ id: string; url: string } | null> {
  let id = (await findFolder(t, "EClub Backup", "root")) ?? (await makeFolder(t, "EClub Backup", null));
  for (const n of path.map(cleanName)) {
    if (!id) return null;
    id = (await findFolder(t, n, id)) ?? (await makeFolder(t, n, id));
  }
  return id ? { id, url: `https://drive.google.com/drive/folders/${id}` } : null;
}

/** Ambil isi file dari Drive EClub: lewat API key (file publik), cadangan lewat server (file kecil). */
export async function fetchEclubFile(f: { id: string; driveId: string }, apiKey?: string | null): Promise<Blob> {
  if (apiKey) {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${f.driveId}?alt=media&key=${encodeURIComponent(apiKey)}`).catch(() => null);
    if (r?.ok) return r.blob();
  }
  const r = await fetch(`/api/bukti/unduh/${f.id}`).catch(() => null);
  if (!r?.ok) {
    const j = (await r?.json().catch(() => ({}))) as { error?: string } | undefined;
    throw new Error(j?.error ?? "Gagal mengambil file dari Drive EClub.");
  }
  return r.blob();
}

/** Salin satu bukti ke folder backup di Drive pribadi. Hasil: link file di Drive pribadi. */
export async function backupOne(t: string, f: { id: string; driveId: string; name: string | null; mime: string | null }, folderId: string, apiKey?: string | null): Promise<string> {
  const blob = await fetchEclubFile(f, apiKey);
  const typed = f.mime && !blob.type ? new Blob([blob], { type: f.mime }) : blob;
  const r = await send(t, { name: f.name || "Bukti EClub", parents: [folderId], description: "Backup bukti dari aplikasi EClub (eclub.co.id). File ini milik Anda dan hanya bisa dibuka oleh Anda, kecuali Anda membagikannya." }, typed);
  if (!r.ok) {
    if (r.status === 403) throw new Error("Drive Anda menolak (mungkin penuh).");
    if (r.status === 401) throw new Error("Sesi Google habis. Tekan Backup lagi.");
    throw new Error("Gagal menyimpan ke Drive Anda.");
  }
  const j = (await r.json()) as { id: string; webViewLink?: string };
  return j.webViewLink ?? `https://drive.google.com/file/d/${j.id}/view`;
}

/* ---------- Cek link Google Drive yang ditempel: bisa dibuka siapa saja? ---------- */
/** Id file/folder dari link Google Drive / Docs. */
export function googleLinkId(url: string): string | null {
  if (!/^https:\/\/(drive|docs)\.google\.com\//.test(url.trim())) return null;
  const m = url.match(/\/(?:d|folders)\/([\w-]{20,})/) ?? url.match(/[?&]id=([\w-]{20,})/);
  return m?.[1] ?? null;
}

/**
 * "ok" = siapa saja yang memiliki link bisa membuka; "locked" = masih terkunci (minta akses);
 * "unknown" = bukan link Google / tidak bisa dicek. Memakai Google API key (tanpa login).
 */
export async function checkGoogleLink(url: string, apiKey?: string | null): Promise<"ok" | "locked" | "unknown"> {
  const id = googleLinkId(url);
  if (!id || !apiKey) return "unknown";
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=id&supportsAllDrives=true&key=${encodeURIComponent(apiKey)}`).catch(() => null);
  if (!r) return "unknown";
  if (r.ok) return "ok";
  return r.status === 404 || r.status === 403 ? "locked" : "unknown";
}
