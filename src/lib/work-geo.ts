/** Lokasi kerja (SQL 182): aturan pemilik dan pembaca titik. Dipakai di server dan di klien. */
export type GeoKind = "ws" | "shop";
export type GeoPlace = { name: string; lat: number; lng: number };
export type GeoRule = { active: boolean; radius: number; places: GeoPlace[]; free_users: string[] };
export type GeoResult = { ok: boolean; why?: "weak" | "far"; place?: string; dist?: number; radius?: number; acc?: number; error?: string };

export const GEO_EMPTY: GeoRule = { active: false, radius: 100, places: [], free_users: [] };
export const GEO_RADIUS = [50, 100, 200, 500, 1000];
export const GEO_MAX = 10;
/** Penanda di <form>: pengirimannya ditahan sampai lokasinya cocok (components/geo/host.tsx). */
export const geoTag = (kind: GeoKind, id: string, on = true) => (on ? { "data-geo": `${kind}:${id}` } : {});

export const meters = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km`);
export const mapHref = (p: { lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;

/** Titik dari teks yang ditempel: "-7.80, 110.36" atau link Google Maps yang panjang. */
export function readPoint(text: string): { lat: number; lng: number } | null {
  let t = text.trim();
  try { t = decodeURIComponent(t); } catch {}
  const N = "(-?\\d{1,3}\\.\\d{2,})";
  // Urutan penting: titik tempatnya (!3d!4d / q=) lebih tepat daripada tengah layar peta (@).
  for (const re of [new RegExp(`!3d${N}!4d${N}`), new RegExp(`[?&](?:q|query|ll|destination)=(?:loc:)?${N},\\s*\\+?${N}`), new RegExp(`/(?:search|place)/${N},\\s*\\+?${N}`), new RegExp(`@${N},${N}`), new RegExp(`^\\(?${N}\\s*[,; ]\\s*${N}\\)?$`)]) {
    const m = t.match(re);
    if (!m) continue;
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  return null;
}
