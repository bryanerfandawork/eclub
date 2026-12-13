/**
 * Alamat tujuan setelah masuk/daftar/simpan harus halaman di EClub sendiri.
 * Menolak "//situs-lain", "/\situs-lain" (browser membacanya sebagai situs lain), dan alamat penuh "https://…".
 */
export function safePath(v: unknown, fallback = "/dashboard"): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s.startsWith("/") || s.startsWith("//") || s.includes("\\") || /[\u0000-\u001f]/.test(s)) return fallback;
  return s.slice(0, 300);
}

/** Link luar yang boleh dibuka dari aplikasi: hanya http(s). Selain itu (mis. "javascript:") → null. */
export function safeHref(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return /^https?:\/\/[^\s]+$/i.test(s) ? s : null;
}

/** Rapikan link yang diketik/ditempel pengguna: "drive.google.com/…" → "https://drive.google.com/…"; skema lain ditolak (""). */
export function cleanLink(v: unknown, max = 500): string {
  const s = (typeof v === "string" ? v : "").trim().slice(0, max);
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return safeHref(s) ?? "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return "";
  return /^[^\s/]+\.[^\s]+$/.test(s) ? `https://${s}` : "";
}
