import "server-only";
import { distM, type Place } from "./linimasa";

/**
 * Tempat di sekitar dari OpenStreetMap. Dipakai check-in Linimasa: daftar tempat dibuat dari GPS, dan saat
 * menyimpan tempatnya dicek ulang di server supaya tidak bisa dikarang.
 * Sumber: Overpass (3 server cadangan, dicoba bergantian) + Nominatim sebagai cadangan terakhir.
 */
const MIRRORS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const NOMINATIM = "https://nominatim.openstreetmap.org";
const UA = "EClub/1.0 (+https://www.eclub.co.id)";

type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

async function overpass(q: string): Promise<El[] | null> {
  for (const url of MIRRORS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": UA, accept: "application/json" },
        body: "data=" + encodeURIComponent(q),
        signal: AbortSignal.timeout(7000),
        cache: "no-store",
      });
      if (!res.ok) {
        console.error("overpass", url, res.status);
        continue;
      }
      const j = (await res.json()) as { elements?: El[] };
      return j.elements ?? [];
    } catch (e) {
      console.error("overpass", url, (e as Error).message);
    }
  }
  return null;
}

async function nominatim<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${NOMINATIM}${path}`, { headers: { "user-agent": UA, "accept-language": "id" }, signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!res.ok) {
      console.error("nominatim", res.status);
      return null;
    }
    return (await res.json()) as T;
  } catch (e) {
    console.error("nominatim", (e as Error).message);
    return null;
  }
}

type NomPlace = { osm_type?: string; osm_id?: number; lat?: string; lon?: string; name?: string; type?: string; category?: string; address?: Record<string, string> };

const fix = (n: number) => Number(n.toFixed(6));
const refOf = (e: El) => `${e.type[0]}${e.id}`;
const TYPE_ID: Record<string, string> = { place_of_worship: "masjid/tempat ibadah", cafe: "kafe", restaurant: "rumah makan", fast_food: "warung makan", school: "sekolah", university: "kampus", college: "kampus", hospital: "rumah sakit", clinic: "klinik", pharmacy: "apotek", bank: "bank", atm: "ATM", fuel: "SPBU", marketplace: "pasar", convenience: "minimarket", supermarket: "supermarket", mall: "mal", park: "taman", hotel: "hotel", village: "desa", hamlet: "dusun", neighbourhood: "kampung", townhall: "kantor desa", government: "kantor pemerintah", company: "kantor", yes: "gedung" };
const typeOf = (t: Record<string, string>) => {
  const k = t.amenity || t.shop || t.tourism || t.leisure || t.office || t.healthcare || t.craft || t.historic || t.sport || t.place || t.building || "tempat";
  return TYPE_ID[k] ?? k.replace(/_/g, " ");
};
const KEYS = '[~"^(amenity|shop|tourism|leisure|office|building|craft|healthcare|historic|place|sport)$"~"."]';
/** Radius check-in (meter): daftar, pencarian, dan verifikasi memakai angka yang sama. */
export const CHECKIN_RADIUS = 1000;
const AREA_Q = (p: string) => `[out:json][timeout:8];is_in(${p})->.a;area.a["admin_level"~"^(4|5|6|7|8|9)$"]["name"];out tags;`;
const cityOf = (a: Record<string, string> | undefined) => a?.city || a?.town || a?.county || a?.regency || a?.state || null;

function areasOf(els: El[]) {
  return els.filter((e) => e.type === "area" && e.tags?.name).sort((x, y) => Number(y.tags?.admin_level ?? 0) - Number(x.tags?.admin_level ?? 0));
}

/**
 * Daftar tempat sekitar (q kosong) atau saran dari ketikan (q diisi), semua dalam CHECKIN_RADIUS.
 * Ganti penyedia (mis. Google Places) cukup di fungsi ini + verifyPlace; format Place tetap.
 */
export async function nearby(lat: number, lng: number, q = ""): Promise<{ places: Place[]; area: { ref: string; name: string; city: string | null } | null } | null> {
  const p = `${fix(lat)},${fix(lng)}`;
  const term = q.replace(/["\\\[\]{}()*+?.^$|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  const R = CHECKIN_RADIUS;
  const placeQ = term
    ? `[out:json][timeout:8];nwr(around:${R},${p})["name"~"${term}",i];out center 40;`
    : `[out:json][timeout:8];(nwr(around:${R},${p})["name"]${KEYS};nwr(around:${R},${p})["name"]["highway"~"^(pedestrian|footway)$"];);out center 120;`;
  const [els, ar, found] = await Promise.all([
    overpass(placeQ),
    term ? Promise.resolve(null) : overpass(AREA_Q(p)),
    term ? nominatim<NomPlace[]>(`/search?format=jsonv2&limit=15&bounded=1&q=${encodeURIComponent(term)}&viewbox=${fix(lng - 0.0095)},${fix(lat + 0.0095)},${fix(lng + 0.0095)},${fix(lat - 0.0095)}`) : Promise.resolve(null),
  ]);
  let area: { ref: string; name: string; city: string | null } | null = null;
  const areas = ar ? areasOf(ar) : [];
  if (areas[0]) {
    const city = areas.find((e) => ["5", "6"].includes(e.tags?.admin_level ?? ""))?.tags?.name ?? null;
    // Overpass "area" id = 3600000000 + id relasi.
    area = { ref: `r${Number(areas[0].id) - 3600000000}`, name: areas[0].tags!.name, city: city && city !== areas[0].tags!.name ? city : null };
  }
  const places: Place[] = [];
  const seen = new Set<string>();
  for (const e of els ?? []) {
    if (!e.tags?.name) continue;
    const c = e.center ?? (e.lat !== undefined ? { lat: e.lat, lon: e.lon! } : null);
    if (!c) continue;
    const key = e.tags.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const dist = Math.round(distM({ lat, lng }, { lat: c.lat, lng: c.lon }));
    if (dist > R) continue;
    places.push({ ref: refOf(e), name: e.tags.name.slice(0, 120), type: typeOf(e.tags), dist });
  }
  for (const n of found ?? []) {
    if (!n.osm_type || !n.osm_id || !n.name || !n.lat || !n.lon) continue;
    const dist = Math.round(distM({ lat, lng }, { lat: Number(n.lat), lng: Number(n.lon) }));
    if (dist > R || seen.has(n.name.toLowerCase())) continue;
    seen.add(n.name.toLowerCase());
    places.push({ ref: `${n.osm_type[0]}${n.osm_id}`, name: n.name.slice(0, 120), type: TYPE_ID[n.type ?? ""] ?? (n.type || "tempat").replace(/_/g, " "), dist });
  }
  if (term) {
    places.sort((a, b) => a.dist - b.dist);
    return { places: places.slice(0, 30), area: null };
  }
  // Cadangan: Overpass tidak bisa dihubungi -> tempat terdekat + wilayah dari Nominatim.
  if (!els || !area || places.length < 3) {
    const n = await nominatim<NomPlace>(`/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${fix(lat)}&lon=${fix(lng)}`);
    if (n?.osm_type && n.osm_id && n.name && !places.some((x) => x.name.toLowerCase() === n.name!.toLowerCase())) {
      const d = n.lat && n.lon ? Math.round(distM({ lat, lng }, { lat: Number(n.lat), lng: Number(n.lon) })) : 0;
      places.unshift({ ref: `${n.osm_type[0]}${n.osm_id}`, name: n.name.slice(0, 120), type: n.type || n.category || "tempat", dist: d });
    }
    if (!area && n?.address) {
      const city = cityOf(n.address);
      // Wilayah (kelurahan/kecamatan) sebagai relasi OSM supaya bisa dicek ulang.
      const r = await nominatim<NomPlace>(`/reverse?format=jsonv2&addressdetails=0&zoom=14&lat=${fix(lat)}&lon=${fix(lng)}`);
      if (r?.osm_type === "relation" && r.osm_id && r.name) area = { ref: `r${r.osm_id}`, name: r.name, city: city && city !== r.name ? city : null };
    }
    if (!area && !places.length) return null;
  }
  places.sort((a, b) => a.dist - b.dist);
  return { places: places.slice(0, 60), area };
}

/**
 * Cek ulang tempat yang dipilih: harus ada di OpenStreetMap dan dekat titik GPS (tempat/bangunan maks CHECKIN_RADIUS + 100 m;
 * wilayah = titik GPS harus berada di dalamnya). Nama diambil dari OSM, bukan dari HP.
 */
export async function verifyPlace(ref: string, lat: number, lng: number): Promise<{ name: string; area: string | null } | null> {
  const m = /^([nwr])(\d{1,15})$/.exec(ref);
  if (!m) return null;
  const p = `${fix(lat)},${fix(lng)}`;
  const type = { n: "node", w: "way", r: "relation" }[m[1] as "n" | "w" | "r"];
  const [els, ar] = await Promise.all([overpass(`[out:json][timeout:8];${type}(${m[2]});out center;`), overpass(AREA_Q(p))]);
  const areas = ar ? areasOf(ar) : [];
  const el = els?.find((e) => e.type === type && String(e.id) === m[2]);
  if (el?.tags?.name) {
    if (type === "relation" && el.tags.admin_level) {
      if (ar) {
        if (!areas.some((a) => Number(a.id) - 3600000000 === Number(m[2]))) return null;
        const city = areas.find((a) => ["5", "6"].includes(a.tags?.admin_level ?? ""))?.tags?.name ?? null;
        return { name: el.tags.name.slice(0, 120), area: city && city !== el.tags.name ? city : null };
      }
    } else {
      const c = el.center ?? (el.lat !== undefined ? { lat: el.lat, lon: el.lon! } : null);
      if (!c || distM({ lat, lng }, { lat: c.lat, lng: c.lon }) > CHECKIN_RADIUS + 100) return null;
      return { name: el.tags.name.slice(0, 120), area: areas[0]?.tags?.name ?? null };
    }
  }
  // Cadangan Nominatim.
  const [look, here] = await Promise.all([
    nominatim<NomPlace[]>(`/lookup?format=jsonv2&addressdetails=1&osm_ids=${m[1].toUpperCase()}${m[2]}`),
    nominatim<NomPlace>(`/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${fix(lat)}&lon=${fix(lng)}`),
  ]);
  const o = look?.[0];
  if (!o?.name) return null;
  const city = cityOf(here?.address ?? o.address);
  if (type === "relation" && (o.category === "boundary" || o.type === "administrative")) {
    const vals = Object.values(here?.address ?? {}).map((v) => v.toLowerCase());
    if (!vals.includes(o.name.toLowerCase())) return null;
    return { name: o.name.slice(0, 120), area: city && city !== o.name ? city : null };
  }
  if (!o.lat || !o.lon || distM({ lat, lng }, { lat: Number(o.lat), lng: Number(o.lon) }) > CHECKIN_RADIUS + 100) return null;
  return { name: o.name.slice(0, 120), area: here?.address?.village || here?.address?.suburb || city };
}
