/**
 * Waktu sholat menurut kriteria Kemenag RI: Subuh -20°, Isya -18°, Ashar bayangan 1x (Syafi'i), ihtiyat 2 menit.
 * Dihitung sendiri (tanpa layanan luar), jadi lokasi anggota tidak pernah dikirim ke siapa pun.
 * Dicocokkan dengan jadwal Bimas Islam Desember 2026 untuk Yogyakarta & Makassar (lihat docs/HANDOFF.md).
 */
export type PrayerKey = "subuh" | "dzuhur" | "ashar" | "maghrib" | "isya";
export type Place = { lat: number; lng: number; /** Menit dari UTC: WIB 420, WITA 480, WIT 540. */ tz: number; label: string };

const R = Math.PI / 180;
const sin = (d: number) => Math.sin(d * R);
const cos = (d: number) => Math.cos(d * R);
const acosd = (x: number) => (x < -1 || x > 1 ? NaN : Math.acos(x) / R);

/** Deklinasi matahari & perata waktu (menit). Rumus ringkas Astronomical Almanac, teliti di bawah setengah menit. */
function sun(t: number) {
  const n = t / 86_400_000 + 2440587.5 - 2451545;
  const g = 357.529 + 0.98560028 * n;
  const q = 280.459 + 0.98564736 * n;
  const l = q + 1.915 * sin(g) + 0.02 * sin(2 * g);
  const e = 23.439 - 0.00000036 * n;
  const ra = Math.atan2(cos(e) * sin(l), cos(l)) / R;
  let eq = (q - ra) % 360;
  if (eq > 180) eq -= 360;
  if (eq < -180) eq += 360;
  return { dec: Math.asin(sin(e) * sin(l)) / R, eq: eq * 4 };
}

/** Jadwal Kemenag memberi Dzuhur & Maghrib 1 menit lebih. Lebih baik lewat sedikit daripada mendahului waktunya. */
const IHTIYAT = 2;

/** Menit sejak tengah malam waktu setempat. null = matahari tidak mencapai sudut itu (daerah dekat kutub). */
export function prayerTimes(day: string, p: Pick<Place, "lat" | "lng" | "tz">): Record<PrayerKey, number> | null {
  const midnight = Date.parse(`${day}T00:00:00Z`) - p.tz * 60_000;
  // Posisi matahari dihitung ulang di sekitar jam masing-masing waktu.
  const at = (guess: number, f: (s: { dec: number; noon: number }) => number, extra = 0) => {
    let m = guess;
    for (let i = 0; i < 2; i++) {
      const s = sun(midnight + m * 60_000);
      m = f({ dec: s.dec, noon: 720 + p.tz - p.lng * 4 - s.eq });
    }
    return Math.ceil(m + IHTIYAT + extra - 0.01);
  };
  const arc = (alt: number, dec: number) => acosd((sin(alt) - sin(p.lat) * sin(dec)) / (cos(p.lat) * cos(dec))) * 4;
  const r = {
    subuh: at(270, ({ dec, noon }) => noon - arc(-20, dec)),
    dzuhur: at(720, ({ noon }) => noon, 1),
    ashar: at(900, ({ dec, noon }) => noon + arc(Math.atan(1 / (1 + Math.tan(Math.abs(p.lat - dec) * R))) / R, dec)),
    maghrib: at(1080, ({ dec, noon }) => noon + arc(-0.8333, dec), 1),
    isya: at(1150, ({ dec, noon }) => noon + arc(-18, dec)),
  };
  return Object.values(r).every(Number.isFinite) ? r : null;
}

/** 907 → "15.07" */
export const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}.${String(Math.round(m) % 60).padStart(2, "0")}`;
export const zoneName = (tz: number) => (tz === 420 ? "WIB" : tz === 480 ? "WITA" : tz === 540 ? "WIT" : "waktu setempat");

/** Tanggal & menit sejak tengah malam di lokasi anggota. */
export function localNow(tz: number, now = Date.now()) {
  const d = new Date(now + tz * 60_000);
  return { day: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

/** Waktu sholat yang sedang berjalan (yang terakhir masuk). Sebelum Subuh = Isya kemarin, dianggap null. */
export function currentPrayer(place: Place | null, now = Date.now()): { k: PrayerKey; at: number; ago: number } | null {
  if (!place) return null;
  const { day, min } = localNow(place.tz, now);
  const t = prayerTimes(day, place);
  if (!t) return null;
  const list = (Object.entries(t) as [PrayerKey, number][]).filter(([, m]) => m <= min).sort((a, b) => b[1] - a[1]);
  return list.length ? { k: list[0][0], at: list[0][1], ago: min - list[0][1] } : null;
}

/** Waktu sholat berikutnya. Sesudah Isya = Subuh besok. */
export function nextPrayer(place: Place | null, now = Date.now()): { k: PrayerKey; at: number } | null {
  if (!place) return null;
  for (const at of [now, now + 86_400_000]) {
    const { day, min } = localNow(place.tz, at);
    const t = prayerTimes(day, place);
    const hit = t && (Object.entries(t) as [PrayerKey, number][]).find(([, m]) => at !== now || m > min);
    if (hit) return { k: hit[0], at: hit[1] };
  }
  return null;
}
