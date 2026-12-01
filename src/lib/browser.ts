/**
 * Deteksi jenis browser di sisi klien (khusus untuk panduan, bukan keamanan).
 * Dipakai alur verifikasi email dan langkah notifikasi.
 */

export function isAndroid() {
  return typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
}

/**
 * Browser di dalam aplikasi lain (WebView Gmail/Instagram/Facebook/LINE/TikTok, dsb.).
 * Catatan: Chrome Custom Tab (yang dipakai Gmail Android secara bawaan) memakai mesin Chrome
 * dan tidak bisa dibedakan dari Chrome biasa lewat user agent.
 */
export function isInAppBrowser() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /; wv\)|FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|Twitter|GSA\/|MicroMessenger|WhatsApp/i.test(ua);
}

/** Tautan yang membuka alamat ini di aplikasi Chrome (Android). */
export function chromeIntentUrl(path: string) {
  const host = typeof location !== "undefined" ? location.host : "www.eclub.co.id";
  const fallback = encodeURIComponent(`https://${host}${path}`);
  return `intent://${host}${path}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${fallback};end`;
}

/** Hitung berapa kali jendela izin notifikasi ditutup tanpa memilih (Chrome memblokir otomatis setelah ±3 kali). */
const DISMISS_KEY = "eclub_push_dismiss";
export function pushDismissCount() {
  try {
    return Number(localStorage.getItem(DISMISS_KEY) || 0);
  } catch {
    return 0;
  }
}
export function addPushDismiss() {
  try {
    localStorage.setItem(DISMISS_KEY, String(pushDismissCount() + 1));
  } catch {}
}
export function clearPushDismiss() {
  try {
    localStorage.removeItem(DISMISS_KEY);
  } catch {}
}
