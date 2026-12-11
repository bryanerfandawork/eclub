"use client";

/**
 * Upload bukti ke Google Drive milik member sendiri (bukan Drive EClub).
 * Izin yang diminta hanya "drive.file": EClub hanya bisa melihat file yang diupload lewat EClub,
 * tidak bisa membaca file lain di Drive member. EClub menyimpan link-nya saja.
 */

export type DriveConfig = { clientId: string | null; allowed: boolean };

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const FOLDER = "EClub Bukti";
const FOLDER_KEY = "eclub_drive_folder";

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

async function folderId(t: string): Promise<string | null> {
  const cached = localStorage.getItem(FOLDER_KEY);
  if (cached) {
    const r = await api(`/drive/v3/files/${cached}?fields=id,trashed`, t);
    if (r.ok && !(await r.json()).trashed) return cached;
  }
  const q = encodeURIComponent(`name='${FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const found = await api(`/drive/v3/files?q=${q}&fields=files(id)&pageSize=1`, t);
  let id: string | null = found.ok ? ((await found.json()).files?.[0]?.id ?? null) : null;
  if (!id) {
    const made = await api("/drive/v3/files?fields=id", t, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: FOLDER, mimeType: "application/vnd.google-apps.folder" }),
    });
    id = made.ok ? (await made.json()).id : null;
  }
  if (id) localStorage.setItem(FOLDER_KEY, id);
  return id;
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

export const MAX_MB = 25;

/** Upload ke folder "EClub Bukti" di Drive member. Hasil: link Drive (siapa pun yang punya link bisa melihat). */
export async function uploadToDrive(t: string, file: File, label: string): Promise<{ url: string; shared: boolean }> {
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`File terlalu besar (maks ${MAX_MB} MB).`);
  const blob = await prepare(file);
  const parent = await folderId(t);
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const ext = blob !== file ? ".jpg" : "";
  const base = file.name && !/^(image|blob)(\.\w+)?$/i.test(file.name) ? file.name.replace(/\.\w+$/, "") : "foto";
  const name = `${label} ${day} ${base}`.slice(0, 120) + (ext || (file.name.match(/\.\w+$/)?.[0] ?? ""));
  const meta = { name, ...(parent ? { parents: [parent] } : {}) };
  const b = "eclub" + Math.random().toString(36).slice(2);
  const body = new Blob([
    `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${blob.type || "application/octet-stream"}\r\n\r\n`,
    blob,
    `\r\n--${b}--`,
  ]);
  const r = await api("/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink", t, { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${b}` }, body });
  if (!r.ok) {
    if (r.status === 403) throw new Error("Google Drive menolak. Pastikan Drive Anda tidak penuh, lalu coba lagi.");
    if (r.status === 401) throw new Error("Sesi Google habis. Tekan upload lagi.");
    throw new Error("Upload gagal. Cek internet lalu coba lagi.");
  }
  const f = (await r.json()) as { id: string; webViewLink?: string };
  // Supaya tim / pengelola buku bisa membuka buktinya lewat link.
  const p = await api(`/drive/v3/files/${f.id}/permissions`, t, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "reader", type: "anyone" }) }).catch(() => null);
  return { url: f.webViewLink ?? `https://drive.google.com/file/d/${f.id}/view`, shared: !!p?.ok };
}

/** Link bukti yang boleh disimpan: hanya https. */
export const isProofUrl = (v: string) => /^https:\/\/\S+$/.test(v.trim()) && v.trim().length <= 500;
