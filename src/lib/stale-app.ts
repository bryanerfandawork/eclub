/**
 * Saat aplikasi baru saja diperbarui (deploy baru di Vercel) sementara tab lama masih terbuka,
 * file JavaScript lama / tombol simpan lama (server action) tidak dikenali lagi oleh server.
 * Ciri-cirinya bisa dikenali dari pesan error-nya; obatnya cukup muat ulang halaman sekali.
 */
const STALE = /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|Importing a module script failed|Server Action.*not found|failed-to-find-server-action/i;

export function isStaleAppError(err: unknown): boolean {
  if (!err) return false;
  const e = err as { name?: string; message?: string; digest?: string };
  return STALE.test(`${e.name ?? ""} ${e.message ?? ""} ${e.digest ?? ""} ${typeof err === "string" ? err : ""}`);
}

const KEY = "eclub_auto_reload_at";

/** Muat ulang otomatis, paling banyak sekali per 30 detik (supaya tidak berputar terus). Mengembalikan true bila memuat ulang. */
export function reloadOnce(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 30_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* sessionStorage tidak tersedia: tetap coba muat ulang sekali */
  }
  window.location.reload();
  return true;
}
