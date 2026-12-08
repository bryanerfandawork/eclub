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

/** Perangkat Apple dengan layar sentuh (iPhone/iPad). iPad baru menyamar sebagai Mac, jadi dicek lewat layar sentuh. */
export function isIos() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** Sedang dibuka dari ikon di layar utama (bukan dari tab browser). */
export function isStandalone() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

export type IosBrowser = "safari" | "chrome" | "edge" | "firefox" | "inapp";
export type IosInfo = { browser: IosBrowser; version: number | null; old: boolean };

/**
 * Info iPhone/iPad: browser yang dipakai dan versi iOS.
 * Sejak iOS 16.4 semua browser di iPhone (Safari, Chrome, Edge, Firefox) bisa "Tambah ke Layar Utama",
 * dan notifikasi hanya bisa diizinkan dari ikon di layar utama itu, bukan dari tab browser.
 * Catatan: Safari iOS 26 tetap menulis versi 18 di user agent, jadi versi hanya dipakai untuk mendeteksi iOS lama.
 */
export function iosInfo(): IosInfo | null {
  if (!isIos()) return null;
  const ua = navigator.userAgent;
  const m = ua.match(/OS (\d+)[_.](\d+)/);
  const version = m ? Number(m[1]) + Number(m[2]) / 100 : null;
  const browser: IosBrowser = /CriOS/.test(ua)
    ? "chrome"
    : /EdgiOS/.test(ua)
      ? "edge"
      : /FxiOS/.test(ua)
        ? "firefox"
        : /GSA\/|FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|Twitter|WhatsApp|MicroMessenger/i.test(ua) || !/Safari\//.test(ua)
          ? "inapp"
          : "safari";
  return { browser, version, old: version !== null && version < 16.04 };
}

export const IOS_BROWSER_NAME: Record<IosBrowser, string> = { safari: "Safari", chrome: "Chrome", edge: "Edge", firefox: "Firefox", inapp: "aplikasi lain" };

/** Safari di laptop Mac (bukan iPad). */
export function isMacSafari() {
  if (typeof navigator === "undefined" || isIos()) return false;
  const ua = navigator.userAgent;
  return /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\/|Firefox/.test(ua);
}
