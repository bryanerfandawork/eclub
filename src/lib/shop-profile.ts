/**
 * Profil toko lengkap (SQL 133): jam buka, fasilitas, area layanan, tanya jawab, galeri, kabar, dan ulasan.
 * Isi kolom shops.profile selalu lewat normProfile(), baik sebelum disimpan maupun sebelum ditampilkan,
 * karena pemilik bisa menulis kolom itu langsung.
 */
import { REGENCIES, regencyName } from "./regions";
import { cleanLink } from "./safe-path";
import { SHOP_CATEGORIES, type Shop, type ShopProduct } from "./shop";

// ---------------------------------------------------------------------------
// Jam buka
// ---------------------------------------------------------------------------
/** [buka, tutup] "HH:MM". Tutup lebih awal dari buka = lewat tengah malam. 24 jam = ["00:00", "24:00"]. */
export type Range = [string, string];
/** Kunci "1".."7" = Senin..Minggu. [] = tutup. */
export type Week = Record<string, Range[]>;
export type HoursMode = "week" | "appointment" | "paused";
export type SpecialDay = { from: string; to: string; ranges: Range[]; note: string };
export type MoreHours = { kind: string; week: Week };
/** mode "appointment" = tanpa jam tetap / janji dulu, "paused" = tutup sementara (reopen = tanggal buka lagi). */
export type Hours = { mode: HoursMode; week: Week; special: SpecialDay[]; more: MoreHours[]; reopen: string };

export const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
export const DAY_KEYS = ["1", "2", "3", "4", "5", "6", "7"];
export const FULL_DAY: Range = ["00:00", "24:00"];
export const isFullDay = (r: Range[]) => r.length === 1 && r[0][0] === "00:00" && r[0][1] === "24:00";
export const MORE_KINDS: Record<string, string> = { antar: "Pesan antar", ambil: "Ambil di tempat", dapur: "Pesanan dapur terakhir", janji: "Terima janji temu", online: "Balas chat online", member: "Jam khusus member" };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function normRanges(v: unknown): Range[] {
  if (!Array.isArray(v)) return [];
  const out: Range[] = [];
  for (const r of v.slice(0, 3)) {
    if (!Array.isArray(r)) continue;
    const [a, b] = [String(r[0] ?? ""), String(r[1] ?? "")];
    if (a === "00:00" && b === "24:00") return [FULL_DAY];
    if (TIME.test(a) && TIME.test(b) && a !== b) out.push([a, b]);
  }
  return out.sort((x, y) => mins(x[0]) - mins(y[0]));
}
const normWeek = (v: unknown): Week => Object.fromEntries(DAY_KEYS.map((k) => [k, normRanges(isObj(v) ? v[k] : [])]));

export function normHours(v: unknown): Hours | null {
  if (!isObj(v)) return null;
  const mode = v.mode === "appointment" || v.mode === "paused" ? v.mode : v.mode === "week" ? "week" : null;
  if (!mode) return null;
  const week = normWeek(v.week);
  const special = (Array.isArray(v.special) ? v.special : [])
    .filter(isObj)
    .map((s) => ({ from: str(s.from, 10), to: str(s.to, 10) || str(s.from, 10), ranges: normRanges(s.ranges), note: str(s.note, 60) }))
    .filter((s) => validDate(s.from) && validDate(s.to) && s.to >= s.from)
    .sort((a, b) => a.from.localeCompare(b.from))
    .slice(0, 40);
  const more = (Array.isArray(v.more) ? v.more : [])
    .filter(isObj)
    .map((m) => ({ kind: String(m.kind ?? ""), week: normWeek(m.week) }))
    .filter((m, i, a) => Object.hasOwn(MORE_KINDS, m.kind) && a.findIndex((x) => x.kind === m.kind) === i && DAY_KEYS.some((k) => m.week[k].length));
  const reopen = str(v.reopen, 10);
  return { mode, week, special, more, reopen: mode === "paused" && validDate(reopen) ? reopen : "" };
}
export function validDate(d: string) {
  if (!DATE.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}

/** Zona waktu dari provinsi toko, supaya "Buka sekarang" benar di seluruh Indonesia. */
export function shopZone(province: string | null | undefined): { tz: string; label: "WIB" | "WITA" | "WIT" } {
  const p = String(province ?? "");
  if (/^(81|82|9\d)$/.test(p)) return { tz: "Asia/Jayapura", label: "WIT" };
  if (/^(5[1-3]|6[345]|7\d)$/.test(p)) return { tz: "Asia/Makassar", label: "WITA" };
  return { tz: "Asia/Jakarta", label: "WIB" };
}
export function localNow(tz: string, now = new Date()): { date: string; min: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** "1".."7" (Senin = 1). */
export const dayKey = (d: string) => String(new Date(`${d}T00:00:00Z`).getUTCDay() || 7);
const specialOn = (h: Hours, d: string) => h.special.find((s) => d >= s.from && d <= s.to);
export const rangesOn = (h: Hours, d: string): Range[] => specialOn(h, d)?.ranges ?? h.week[dayKey(d)] ?? [];

export const dot = (t: string) => t.replace(":", ".");
export const rangesText = (r: Range[]) => (!r.length ? "Tutup" : isFullDay(r) ? "Buka 24 jam" : r.map(([a, b]) => `${dot(a)}–${dot(b)}`).join(", "));
const clock = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;
const dateText = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "long", timeZone: "UTC" });
export const spanText = (s: SpecialDay) => (s.from === s.to ? dateText(s.from) : `${dateText(s.from)} – ${dateText(s.to)}`);

/** Keadaan yang berlaku hari ini: tutup sementara yang tanggal bukanya sudah lewat = jam biasa. */
export const liveMode = (h: Hours, today: string): HoursMode => (h.mode === "paused" && h.reopen && today >= h.reopen ? "week" : h.mode);

export type OpenState = { open: boolean | null; label: string; next: string };

/** Status saat ini. open = null: tanpa jam tetap. next = "besok 08.00" (untuk pesan saat tutup). */
export function openState(h: Hours, province: string | null | undefined, now = new Date()): OpenState {
  if (h.mode === "appointment") return { open: null, label: "Janji dulu", next: "" };
  const { tz } = shopZone(province);
  const { date, min } = localNow(tz, now);
  if (h.mode === "paused") {
    if (!h.reopen) return { open: false, label: "Tutup sementara", next: "" };
    if (date < h.reopen) return { open: false, label: `Tutup sementara · buka lagi ${dateText(h.reopen)}`, next: dateText(h.reopen) };
  }
  // Rentang buka dalam menit sejak tengah malam hari ini, dari kemarin (bisa lewat tengah malam) sampai 14 hari ke depan.
  const spans: [number, number][] = [];
  for (let i = -1; i <= 14; i++)
    for (const [a, b] of rangesOn(h, addDays(date, i))) {
      const s = i * 1440 + mins(a);
      const e = i * 1440 + (b === "24:00" ? 1440 : mins(b)) + (b !== "24:00" && mins(b) <= mins(a) ? 1440 : 0);
      const last = spans[spans.length - 1];
      if (last && s <= last[1]) last[1] = Math.max(last[1], e);
      else spans.push([s, e]);
    }
  const cur = spans.find(([s, e]) => min >= s && min < e);
  if (cur) return { open: true, label: cur[1] - min > 1440 ? "Buka 24 jam" : cur[1] - min <= 60 ? `Segera tutup · ${clock(cur[1])}` : `Buka · tutup ${clock(cur[1])}`, next: "" };
  const nx = spans.find(([s]) => s > min);
  if (!nx) return { open: false, label: "Tutup", next: "" };
  const d = Math.floor(nx[0] / 1440);
  const when = d === 0 ? clock(nx[0]) : d === 1 ? `besok ${clock(nx[0])}` : d < 7 ? `${DAYS[Number(dayKey(addDays(date, d))) - 1]} ${clock(nx[0])}` : `${dateText(addDays(date, d))} ${clock(nx[0])}`;
  return { open: false, label: `Tutup · buka ${when}`, next: when };
}

/** Hari berurutan dengan jam sama digabung: [["Senin–Jumat", "08.00–17.00"], ["Sabtu–Minggu", "Tutup"]]. */
export function weekLines(w: Week): [string, string][] {
  const out: { a: number; b: number; t: string }[] = [];
  DAY_KEYS.forEach((k, i) => {
    const t = rangesText(w[k] ?? []);
    const last = out[out.length - 1];
    if (last && last.t === t) last.b = i;
    else out.push({ a: i, b: i, t });
  });
  return out.map((x) => [x.a === 0 && x.b === 6 ? "Setiap hari" : x.a === x.b ? DAYS[x.a] : `${DAYS[x.a]}–${DAYS[x.b]}`, x.t]);
}
/** Ringkasan maks 80 huruf untuk kolom lama shops.hours. */
export function hoursText(h: Hours): string {
  if (h.mode === "appointment") return "Dengan janji dulu";
  if (h.mode === "paused") return h.reopen ? `Tutup sementara, buka lagi ${dateText(h.reopen)}` : "Tutup sementara";
  const lines = weekLines(h.week).filter(([, t]) => t !== "Tutup").map(([d, t]) => `${d} ${t}`);
  const s = lines.join(", ") || "Tutup";
  return s.length <= 80 ? s : `${s.slice(0, 79)}…`;
}
export const emptyWeek = (): Week => Object.fromEntries(DAY_KEYS.map((k) => [k, []]));
/** Baca tulisan jam lama yang jelas polanya ("Senin-Jumat 08.00-17.00"). Selain itu null: pemilik memilih sendiri. */
export function parseOldHours(v: string | null | undefined): Hours | null {
  const m = /^(setiap hari|tiap hari|senin|selasa|rabu|kamis|jumat|sabtu|minggu)?\s*(?:(?:-|–|s\/d|sampai)\s*(selasa|rabu|kamis|jumat|sabtu|minggu))?\s*,?\s*(?:jam|pukul)?\s*(\d{1,2})[.:](\d{2})\s*(?:-|–|s\/d|sampai)\s*(\d{1,2})[.:](\d{2})\s*(?:wib|wita|wit)?$/i.exec(String(v ?? "").trim());
  if (!m) return null;
  const names = DAYS.map((d) => d.toLowerCase());
  const every = !m[1] || /hari/i.test(m[1]);
  if (every && m[2]) return null;
  const a = every ? 0 : names.indexOf(m[1].toLowerCase());
  const b = every ? 6 : m[2] ? names.indexOf(m[2].toLowerCase()) : a;
  const r: Range = [`${m[3].padStart(2, "0")}:${m[4]}`, `${m[5].padStart(2, "0")}:${m[6]}`];
  if (b < a || !normRanges([r]).length) return null;
  const week = emptyWeek();
  for (let i = a; i <= b; i++) week[DAY_KEYS[i]] = [r];
  return { mode: "week", week, special: [], more: [], reopen: "" };
}

// ---------------------------------------------------------------------------
// Isi profil lainnya
// ---------------------------------------------------------------------------
export const ATTR_GROUPS: { title: string; items: [string, string][] }[] = [
  { title: "Cara belanja", items: [["antar", "🛵 Pesan antar"], ["ambil", "🛍️ Ambil sendiri"], ["ditempat", "🍽️ Makan di tempat"], ["kirim", "📦 Kirim luar kota"], ["panggil", "🏠 Bisa dipanggil ke rumah"], ["custom", "✂️ Terima pesanan khusus"], ["borongan", "📋 Terima pesanan banyak"], ["online", "💻 Layanan online"]] },
  { title: "Pembayaran", items: [["qris", "📱 QRIS"], ["tunai", "💵 Tunai"], ["transfer", "🏦 Transfer bank"], ["cod", "🤝 Bayar di tempat (COD)"], ["kartu", "💳 Kartu debit/kredit"], ["dp", "🧾 Bisa DP"]] },
  { title: "Fasilitas", items: [["motor", "🏍️ Parkir motor"], ["mobil", "🚗 Parkir mobil"], ["wifi", "📶 Wi-Fi"], ["toilet", "🚻 Toilet"], ["musala", "🕌 Musala"], ["ac", "❄️ Ruangan AC"], ["outdoor", "🌳 Tempat duduk luar"], ["colokan", "🔌 Colokan listrik"], ["acara", "🎉 Bisa untuk acara"]] },
  { title: "Kenyamanan", items: [["kursiroda", "♿ Akses kursi roda"], ["anak", "🧒 Ramah anak"], ["lansia", "🧓 Ramah lansia"], ["bebasrokok", "🚭 Area bebas rokok"]] },
  { title: "Tentang usaha", items: [["keluarga", "👨‍👩‍👧 Usaha keluarga"], ["perempuan", "👩 Dikelola perempuan"], ["lokal", "🇮🇩 Produk lokal"], ["rumahan", "🏡 Usaha rumahan"]] },
];
const ATTR = new Map(ATTR_GROUPS.flatMap((g) => g.items));
export const attrLabel = (k: string) => ATTR.get(k) ?? "";

export const PHOTO_KINDS: Record<string, string> = { depan: "Tampak depan", dalam: "Bagian dalam", produk: "Produk", menu: "Daftar menu/harga", tim: "Tim", proses: "Proses kerja", hasil: "Hasil kerja" };
export type GalleryPhoto = { u: string; k: string };
export type Faq = { q: string; a: string };
export type ShopProfile = { hours: Hours | null; cats: string[]; opened: string; area: string[]; attrs: string[]; phone: string; faqs: Faq[]; gallery: GalleryPhoto[] };
export const MAX_GALLERY = 20;
export const MAX_FAQ = 10;
export const MAX_AREA = 20;
/** Kode khusus "melayani seluruh Indonesia". */
export const AREA_ALL = "ID";

/** Hanya link milik Google (Maps, g.page, share.google), supaya tombol "di Google" tidak bisa diarahkan ke situs lain. */
export function googleLink(v: unknown): string {
  // Tombol Bagikan di HP sering menyalin nama toko + link, jadi ambil link-nya saja.
  const text = typeof v === "string" ? v : "";
  const href = cleanLink(text.match(/https?:\/\/\S+/i)?.[0] ?? text, 500);
  try {
    const u = new URL(href);
    return /^(([a-z0-9-]+\.)*google\.(com|co\.id|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})|g\.page|([a-z0-9-]+\.)*goo\.gl|share\.google|g\.co)$/.test(u.hostname) && !u.username && !u.port ? u.href : "";
  } catch {
    return "";
  }
}

const uniq = (a: string[]) => [...new Set(a)];
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
export const isPhotoUrl = (v: unknown): v is string => typeof v === "string" && /^https:\/\/[^\s"'<>]+$/.test(v) && v.length <= 500;

export function normProfile(v: unknown): ShopProfile {
  const o = isObj(v) ? v : {};
  const area = uniq(list(o.area)).filter((x) => x === AREA_ALL || REGENCIES.some((r) => r[0] === x));
  return {
    hours: normHours(o.hours),
    cats: uniq(list(o.cats)).filter((c) => SHOP_CATEGORIES.some((x) => x.key === c)).slice(0, 3),
    opened: /^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/.test(str(o.opened, 7)) ? str(o.opened, 7) : "",
    area: area.includes(AREA_ALL) ? [AREA_ALL] : area.slice(0, MAX_AREA),
    attrs: uniq(list(o.attrs)).filter((a) => ATTR.has(a)),
    phone: str(o.phone, 20).replace(/[^\d+]/g, "").replace(/(?!^)\+/g, ""),
    faqs: (Array.isArray(o.faqs) ? o.faqs : []).filter(isObj).map((f) => ({ q: str(f.q, 120), a: str(f.a, 500) })).filter((f) => f.q && f.a).slice(0, MAX_FAQ),
    gallery: (Array.isArray(o.gallery) ? o.gallery : []).filter(isObj).filter((g) => isPhotoUrl(g.u)).map((g) => ({ u: String(g.u), k: Object.hasOwn(PHOTO_KINDS, String(g.k)) ? String(g.k) : "produk" })).slice(0, MAX_GALLERY),
  };
}
export const shortRegency = (c: string) => (regencyName(c) ?? "").replace(/^Kab\. |^Kota (Administrasi )?/, "");
export const areaText = (a: string[]) => (a.includes(AREA_ALL) ? "Seluruh Indonesia" : a.map(shortRegency).filter(Boolean).join(", "));
export function openedText(v: string): string {
  if (!v) return "";
  if (v.length === 4) return v;
  return new Date(`${v}-01T00:00:00Z`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
}

// ---------------------------------------------------------------------------
// Kabar, ulasan, performa
// ---------------------------------------------------------------------------
export type PostKind = "news" | "offer" | "event";
export type ShopPost = { id: string; shop_id: string; kind: PostKind; title: string; body: string | null; photo: string | null; starts_on: string | null; ends_on: string | null; created_at: string };
export const POST_KIND: Record<PostKind, { label: string; emoji: string; hint: string }> = {
  news: { label: "Kabar", emoji: "📣", hint: "mis. Menu baru: es kopi pandan" },
  offer: { label: "Promo", emoji: "🏷️", hint: "mis. Beli 2 gratis 1 sampai Minggu" },
  event: { label: "Acara", emoji: "🎉", hint: "mis. Bazar di Alun-alun, Sabtu 10.00" },
};
/** Masih tampil di etalase? (tanggal WIB) */
export const postLive = (p: Pick<ShopPost, "ends_on">, today: string) => !p.ends_on || p.ends_on >= today;
export function postDates(p: Pick<ShopPost, "starts_on" | "ends_on">): string {
  if (p.starts_on && p.ends_on) return spanText({ from: p.starts_on, to: p.ends_on, ranges: [], note: "" });
  if (p.starts_on) return `Mulai ${dateText(p.starts_on)}`;
  return p.ends_on ? `Sampai ${dateText(p.ends_on)}` : "";
}

export type ShopReview = { id: string; shop_id: string; name: string; rating: number; body: string | null; reply: string | null; replied_at: string | null; hidden: boolean; reported_at: string | null; created_at: string };
export type Rating = { avg: number; n: number };
export const stars1 = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export type ShopStat = { day: string; views: number; wa: number; maps: number; phone: number; link: number; share: number };
export const STAT_KINDS = ["wa", "maps", "phone", "link", "share"] as const;

/** Kelengkapan profil: yang paling memengaruhi pembeli didahulukan. */
export function profileSteps(shop: Shop, products: ShopProduct[], posts: number): { done: boolean; label: string; why: string; href: string }[] {
  const p = normProfile(shop.profile);
  return [
    { done: !!shop.logo_url, label: "Pasang logo", why: "Pembeli mengenali toko Anda.", href: "/bisnis/toko" },
    { done: !!p.hours, label: "Atur jam buka", why: "Tampil tulisan \"Buka sekarang\".", href: "/bisnis/toko#jam" },
    { done: !!shop.whatsapp, label: "Isi WhatsApp", why: "Pesanan masuk ke sini.", href: "/bisnis/toko#kontak" },
    { done: !!shop.cover_url, label: "Pasang foto sampul", why: "Kesan pertama yang rapi.", href: "/bisnis/toko#tampilan" },
    { done: (shop.about ?? "").length >= 40, label: "Tulis cerita usaha", why: "Membuat pembeli percaya.", href: "/bisnis/toko#cerita" },
    { done: products.filter((x) => x.photos.length).length >= 3, label: "3 produk berfoto", why: "Produk berfoto lebih mudah dipilih.", href: "/bisnis/produk" },
    { done: p.gallery.length >= 3, label: "3 foto suasana di galeri", why: "Pembeli tahu seperti apa tempat dan prosesnya.", href: "/bisnis/toko?t=foto" },
    { done: p.attrs.length >= 3, label: "Pilih fasilitas & pembayaran", why: "Menjawab pertanyaan sebelum ditanya.", href: "/bisnis/toko?t=info" },
    { done: !!shop.address || p.area.length > 0, label: "Alamat atau area layanan", why: "Pembeli tahu bisa dijangkau atau tidak.", href: "/bisnis/toko?t=info" },
    { done: posts > 0, label: "Tulis kabar pertama", why: "Toko terlihat aktif.", href: "/bisnis/toko?t=kabar" },
  ];
}

const SCHEMA_DAY = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/** Data terstruktur supaya Google membaca nama, jam buka, dan nilai toko. */
export function shopJsonLd(shop: Shop, p: ShopProfile, url: string, rating: Rating | null) {
  const h = p.hours;
  const spec = (days: string[], r: Range, extra: Record<string, string> = {}) => ({ "@type": "OpeningHoursSpecification", ...(days.length ? { dayOfWeek: days } : {}), opens: r[0], closes: r[1] === "24:00" ? "23:59" : r[1], ...extra });
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: shop.name,
    url,
    ...(shop.about || shop.tagline ? { description: (shop.about || shop.tagline)!.slice(0, 750) } : {}),
    ...(shop.cover_url || shop.logo_url ? { image: shop.cover_url || shop.logo_url } : {}),
    ...(shop.logo_url ? { logo: shop.logo_url } : {}),
    ...(p.phone || shop.whatsapp ? { telephone: p.phone || `+${shop.whatsapp}` } : {}),
    ...(shop.address ? { address: { "@type": "PostalAddress", streetAddress: shop.address, addressLocality: shortRegency(shop.regency ?? "") || undefined, addressCountry: "ID" } } : {}),
    ...(p.area.length ? { areaServed: areaText(p.area) } : {}),
    ...(p.opened ? { foundingDate: p.opened } : {}),
    ...(h?.mode === "week"
      ? {
          openingHoursSpecification: DAY_KEYS.flatMap((k, i) => h.week[k].map((r) => spec([SCHEMA_DAY[i]], r))),
          specialOpeningHoursSpecification: h.special.flatMap((s) => (s.ranges.length ? s.ranges : [["00:00", "00:00"] as Range]).map((r) => spec([], r, { validFrom: s.from, validThrough: s.to }))),
        }
      : {}),
    ...(rating && rating.n > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating.avg, reviewCount: rating.n } } : {}),
  };
}
