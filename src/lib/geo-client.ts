import type { GeoKind } from "@/lib/work-geo";

export const GEO_EVT = "eclub:lokasi";
export type GeoAsk = { key: string; resolve: (ok: boolean) => void };

let rules: { at: number; keys: Set<string> } | null = null;
const FRESH = 60_000;

/** Langsung tahu tanpa menunggu server? true / false, atau null bila perlu ditanyakan dulu. */
export const geoKnown = (key: string) => (rules && Date.now() - rules.at < FRESH ? rules.keys.has(key) : null);

/** Apakah Aktivitas / bisnis ini meminta lokasi dari saya. Gagal memuat = lanjut saja, server tetap menjaga. */
export async function geoNeeded(key: string): Promise<boolean> {
  const known = geoKnown(key);
  if (known !== null) return known;
  try {
    const r = await fetch("/api/lokasi", { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!r.ok) return false;
    rules = { at: Date.now(), keys: new Set((await r.json()) as string[]) };
    return rules.keys.has(key);
  } catch {
    return false;
  }
}

/** Panggil sebelum mulai kerja dari kode klien. false = belum di lokasi, jangan lanjut. */
export async function passGeo(kind: GeoKind, id: string): Promise<boolean> {
  const key = `${kind}:${id}`;
  if (!(await geoNeeded(key))) return true;
  return new Promise((resolve) => window.dispatchEvent(new CustomEvent<GeoAsk>(GEO_EVT, { detail: { key, resolve } })));
}

export type Fix = { lat: number; lng: number; acc: number };
/** Posisi terbaik: langsung dipakai bila sudah teliti, selain itu menunggu sebentar sampai sinyalnya membaik. */
export function readFix(): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject("unsupported");
    let best: Fix | null = null;
    let settle: ReturnType<typeof setTimeout> | undefined;
    let over = false;
    const end = (why?: string) => {
      if (over) return;
      over = true;
      navigator.geolocation.clearWatch(id);
      clearTimeout(settle);
      if (best) resolve(best);
      else reject(why ?? "timeout");
    };
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const f = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy };
        if (!best || f.acc < best.acc) best = f;
        if (best.acc <= 40) setTimeout(end, 0);
        else settle ??= setTimeout(end, 6000);
      },
      (e) => setTimeout(() => end(e.code === 1 ? "denied" : "timeout"), 0),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  });
}
