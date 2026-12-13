/**
 * Teman Tumbuh: avatar EClub yang menemani member (Ridha, 13 Des 2026).
 * - Gender awal mengikuti gender member, lalu bisa diganti.
 * - "Makan" = laporan harian (rencana selesai, kebiasaan, syukur, lapor uang). Makin banyak, makin senang.
 * - Pagi selalu segar lagi; malam tanpa laporan jadi lesu (sedih yang lembut, bukan menghukum).
 * - Gratis: avatar dasar (warna bawaan). Plus: ganti warna kulit, rambut/hijab, dan baju.
 */

export type Gender = "L" | "P";
export type HairStyle = "pendek" | "jambul" | "panjang" | "kuncir" | "hijab";
export type Mood = "ceria" | "senang" | "girang" | "lapar" | "sedih" | "lesu" | "kangen";

export type AvatarConfig = {
  gender: Gender;
  style: HairStyle;
  skin: string;
  hair: string;
  outfit: string;
  name: string;
  /** ISO waktu Teman Tumbuh "lahir" (setelah 5 langkah selesai). */
  born_at: string | null;
  /** Barang Toko Avatar yang sedang dipakai (SQL 085). */
  wear: Wear;
};

/** Toko Avatar (game tahap 3): 3 tempat pakai. Harga di sini = cadangan; harga resmi di tabel avatar_catalog. */
export type WearSlot = "head" | "face" | "item";
export type Wear = Partial<Record<WearSlot, string>>;
export type ShopItem = { key: string; slot: WearSlot; label: string; price: number; note: string };
export const SLOT_LABEL: Record<WearSlot, string> = { head: "Kepala", face: "Wajah", item: "Barang bawaan" };
export const SHOP_ITEMS: ShopItem[] = [
  { key: "peci", slot: "head", label: "Peci", price: 60, note: "Rapi untuk Jumat & kajian." },
  { key: "bros_bunga", slot: "head", label: "Bros bunga", price: 60, note: "Manis di rambut atau hijab." },
  { key: "topi_pet", slot: "head", label: "Topi pet", price: 90, note: "Gaya santai pengusaha muda." },
  { key: "topi_koki", slot: "head", label: "Topi koki", price: 120, note: "Untuk pejuang usaha kuliner." },
  { key: "topi_wisuda", slot: "head", label: "Topi wisuda", price: 250, note: "Tanda rajin belajar." },
  { key: "mahkota", slot: "head", label: "Mahkota emas", price: 500, note: "Untuk yang paling konsisten." },
  { key: "kacamata", slot: "face", label: "Kacamata bulat", price: 80, note: "Terlihat cerdas & fokus." },
  { key: "kacamata_hitam", slot: "face", label: "Kacamata hitam", price: 150, note: "Percaya diri maksimal." },
  { key: "buku", slot: "item", label: "Buku", price: 60, note: "Teman belajar setiap hari." },
  { key: "celengan", slot: "item", label: "Celengan", price: 100, note: "Rajin menabung untuk mimpi." },
  { key: "tas", slot: "item", label: "Tas ransel", price: 120, note: "Siap berangkat mengejar mimpi." },
  { key: "piala", slot: "item", label: "Piala", price: 350, note: "Juara di perjalananmu sendiri." },
];
const ITEM_KEYS = new Set(SHOP_ITEMS.map((i) => i.key));
export const itemOf = (key: string | undefined) => SHOP_ITEMS.find((i) => i.key === key);

function parseWear(raw: unknown): Wear {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Wear = {};
  for (const slot of ["head", "face", "item"] as WearSlot[]) {
    const k = r[slot];
    if (typeof k === "string" && ITEM_KEYS.has(k) && itemOf(k)?.slot === slot) out[slot] = k;
  }
  return out;
}

export const SKINS = ["#F6D2B0", "#EBB98F", "#D69C6E", "#B67A4E", "#8A5A38"];
export const HAIRS = ["#2E211A", "#5A3A26", "#8A5A2B", "#C9A24A", "#7A7A7A", "#8B2220"];
/** Hijab memakai daftar warna kain sendiri. */
export const HIJABS = ["#8B2220", "#D4A53A", "#F3EDE4", "#2F4A3A", "#4A5D8A", "#B9748A", "#2E211A"];
export const OUTFITS = ["#8B2220", "#D4A53A", "#2F4A3A", "#4A5D8A", "#B9748A", "#3A3A3A", "#F3EDE4", "#E07A3F"];

export const STYLES: Record<Gender, { key: HairStyle; label: string }[]> = {
  L: [
    { key: "pendek", label: "Rambut pendek" },
    { key: "jambul", label: "Jambul" },
  ],
  P: [
    { key: "hijab", label: "Berhijab" },
    { key: "panjang", label: "Rambut panjang" },
    { key: "kuncir", label: "Kuncir" },
  ],
};

export const DEFAULT_NAME = "Tumbu";

export function defaultAvatar(gender: Gender | null): AvatarConfig {
  const g: Gender = gender ?? "L";
  return {
    gender: g,
    style: g === "P" ? "hijab" : "pendek",
    skin: SKINS[1],
    hair: g === "P" ? HIJABS[0] : HAIRS[0],
    outfit: g === "P" ? OUTFITS[1] : OUTFITS[0],
    name: DEFAULT_NAME,
    born_at: null,
    wear: {},
  };
}

const pick = (v: unknown, list: string[], fallback: string) => (typeof v === "string" && list.includes(v) ? v : fallback);

/** Baca kolom profiles.avatar dengan aman (data lama / kosong / rusak tetap jadi avatar yang valid). */
export function parseAvatar(raw: unknown, gender: Gender | null): AvatarConfig {
  const base = defaultAvatar(gender);
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const g: Gender = r.gender === "L" || r.gender === "P" ? r.gender : base.gender;
  const styles = STYLES[g].map((s) => s.key);
  const style = (typeof r.style === "string" && (styles as string[]).includes(r.style) ? r.style : STYLES[g][0].key) as HairStyle;
  const d = defaultAvatar(g);
  return {
    gender: g,
    style,
    skin: pick(r.skin, SKINS, d.skin),
    hair: pick(r.hair, style === "hijab" ? HIJABS : HAIRS, style === "hijab" ? HIJABS[0] : HAIRS[0]),
    outfit: pick(r.outfit, OUTFITS, d.outfit),
    name: typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 16) : DEFAULT_NAME,
    born_at: typeof r.born_at === "string" ? r.born_at : null,
    wear: parseWear(r.wear),
  };
}

/** Warna bawaan untuk akun Gratis (gaya & nama tetap boleh dipilih). */
export function basicColors(a: AvatarConfig): AvatarConfig {
  const d = defaultAvatar(a.gender);
  return { ...a, skin: d.skin, hair: a.style === "hijab" ? HIJABS[0] : HAIRS[0], outfit: d.outfit };
}

/** 4 "makanan" harian = 4 jenis laporan harian di Hari ini. */
export const FOODS = [
  { key: "rencana", emoji: "🍚", label: "Rencana selesai" },
  { key: "kebiasaan", emoji: "🥗", label: "Kebiasaan" },
  { key: "syukur", emoji: "🍎", label: "Syukur" },
  { key: "uang", emoji: "🥛", label: "Lapor uang" },
] as const;
export type FoodKey = (typeof FOODS)[number]["key"];
export type Feed = Record<FoodKey, boolean>;

/** Suasana hati dari jumlah "makan" hari ini, jam (WIB), dan lama tidak mengisi. */
export function moodOf(fed: number, hour: number, daysAway: number | null): Mood {
  if (fed === 0 && daysAway !== null && daysAway >= 3) return "kangen";
  if (fed >= 3) return "girang";
  if (fed >= 1) return "senang";
  if (hour < 11) return "ceria";
  if (hour < 17) return "lapar";
  if (hour < 21) return "sedih";
  return "lesu";
}

export function moodLine(m: Mood, name: string, first: string): string {
  switch (m) {
    case "girang":
      return `Kenyang dan bahagia! Terima kasih, ${first}. Kita makin dekat ke mimpimu ✨`;
    case "senang":
      return `Enak! Satu lagi laporannya ya, biar ${name} makin semangat.`;
    case "ceria":
      return `Selamat pagi, ${first}! Hari baru, semangat baru. Sarapanku laporan harianmu ya 😊`;
    case "lapar":
      return `${name} mulai lapar nih. Centang satu rencana atau tulis syukur, yuk.`;
    case "sedih":
      return `Hari ini ${name} belum makan... Isi laporan sebentar saja, ${name} langsung ceria lagi.`;
    case "lesu":
      return `Sudah malam, ${name} lemas. Satu laporan kecil sebelum tidur? Besok pagi kita mulai segar lagi.`;
    case "kangen":
      return `${first}, ${name} kangen! Tidak apa-apa sempat berhenti. Yuk mulai lagi dari yang kecil.`;
  }
}

/** Jam sekarang di WIB (0-23). */
export function hourJakarta(d = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(d)) % 24;
}

/** Waktu hari untuk warna langit panggung avatar. */
export function skyOf(hour: number): "pagi" | "siang" | "sore" | "malam" {
  if (hour >= 5 && hour < 11) return "pagi";
  if (hour >= 11 && hour < 15) return "siang";
  if (hour >= 15 && hour < 19) return "sore";
  return "malam";
}
