import "server-only";
import { distM, type Place } from "./linimasa";

/**
 * Tempat di sekitar dari OpenStreetMap (Overpass API, gratis). Dipakai check-in Linimasa:
 * daftar tempat dibuat dari GPS, dan saat menyimpan tempatnya dicek ulang di server supaya tidak bisa dikarang.
 */
const URL = "https://overpass-api.de/api/interpreter";
const UA = "EClub/1.0 (+https://www.eclub.co.id)";

type El = { type: "node" | "way" | "relation"; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

async function run(q: string): Promise<El[] | null> {
  try {
    const res = await fetch(URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": UA },
      body: "data=" + encodeURIComponent(q),
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { elements?: El[] };
    return j.elements ?? [];
  } catch {
    return null;
  }
}

const fix = (n: number) => Number(n.toFixed(6));
const refOf = (e: El) => `${e.type[0]}${e.id}`;
const typeOf = (t: Record<string, string>) => t.amenity || t.shop || t.tourism || t.leisure || t.office || t.place || t.building || "tempat";

export async function nearby(lat: number, lng: number): Promise<{ places: Place[]; area: { ref: string; name: string; city: string | null } | null } | null> {
  const p = `${fix(lat)},${fix(lng)}`;
  const q = `[out:json][timeout:10];
(nwr(around:300,${p})["name"]["amenity"];nwr(around:300,${p})["name"]["shop"];nwr(around:300,${p})["name"]["tourism"];nwr(around:300,${p})["name"]["leisure"];nwr(around:300,${p})["name"]["office"];);
out center 60;
is_in(${p});area._["admin_level"~"^(4|5|6|7|8|9)$"]["name"];out tags;`;
  const els = await run(q);
  if (!els) return null;
  const areas = els.filter((e) => (e.type as string) === "area");
  const sorted = areas.sort((x, y) => Number(y.tags?.admin_level ?? 0) - Number(x.tags?.admin_level ?? 0));
  const small = sorted[0];
  const city = sorted.find((e) => ["5", "6"].includes(e.tags?.admin_level ?? ""))?.tags?.name ?? null;
  // Overpass "area" id = 3600000000 + id relasi.
  const area = small?.tags?.name ? { ref: `r${Number(small.id) - 3600000000}`, name: small.tags.name, city: city && city !== small.tags.name ? city : null } : null;
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const e of els) {
    if ((e.type as string) === "area" || !e.tags?.name) continue;
    const c = e.center ?? (e.lat !== undefined ? { lat: e.lat, lon: e.lon! } : null);
    if (!c) continue;
    const key = e.tags.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    places.push({ ref: refOf(e), name: e.tags.name.slice(0, 120), type: typeOf(e.tags), dist: Math.round(distM({ lat, lng }, { lat: c.lat, lng: c.lon })) });
  }
  places.sort((a, b) => a.dist - b.dist);
  return { places: places.slice(0, 30), area };
}

/**
 * Cek ulang tempat yang dipilih: harus ada di OpenStreetMap dan dekat titik GPS (tempat/bangunan maks 400 m;
 * wilayah = titik GPS harus berada di dalamnya). Nama diambil dari OSM, bukan dari HP.
 */
export async function verifyPlace(ref: string, lat: number, lng: number): Promise<{ name: string; area: string | null } | null> {
  const m = /^([nwr])(\d{1,15})$/.exec(ref);
  if (!m) return null;
  const p = `${fix(lat)},${fix(lng)}`;
  const type = { n: "node", w: "way", r: "relation" }[m[1] as "n" | "w" | "r"];
  const els = await run(`[out:json][timeout:10];${type}(${m[2]});out center;is_in(${p});area._["admin_level"~"^(4|5|6|7|8|9)$"]["name"];out tags;`);
  if (!els) return null;
  const el = els.find((e) => e.type === type && String(e.id) === m[2]);
  const areas = els.filter((e) => (e.type as string) === "area").sort((x, y) => Number(y.tags?.admin_level ?? 0) - Number(x.tags?.admin_level ?? 0));
  const areaLabel = areas[0]?.tags?.name ?? null;
  if (!el?.tags?.name) return null;
  if (type === "relation" && el.tags.admin_level) {
    const inside = areas.some((a) => Number(a.id) - 3600000000 === Number(m[2]));
    if (!inside) return null;
    const city = areas.find((a) => ["5", "6"].includes(a.tags?.admin_level ?? ""))?.tags?.name ?? null;
    return { name: el.tags.name.slice(0, 120), area: city && city !== el.tags.name ? city : null };
  }
  const c = el.center ?? (el.lat !== undefined ? { lat: el.lat, lon: el.lon! } : null);
  if (!c || distM({ lat, lng }, { lat: c.lat, lng: c.lon }) > 400) return null;
  return { name: el.tags.name.slice(0, 120), area: areaLabel };
}

