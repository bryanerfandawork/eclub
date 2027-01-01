import { greetOf } from "./format";
/**
 * Teman Tumbuh: avatar EClub yang menemani member (Ridha, 13 Des 2026).
 * - Gender awal mengikuti gender member, lalu bisa diganti.
 * - "Makan" = laporan harian (rencana selesai, kebiasaan, syukur, lapor uang). Makin banyak, makin senang.
 * - Pagi selalu segar lagi; malam tanpa laporan jadi lesu (sedih yang lembut, bukan menghukum).
 * - Gaya rambut/hijab & warna dibuka dengan poin (semua paket, SQL 087). Plus: seluruh peta terbuka.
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
  /** Tahap tumbuh (lib/growth.ts), diisi server untuk avatar milik sendiri. Tidak disimpan. */
  stage?: number;
};

/** Toko Avatar (game tahap 3): 3 tempat pakai. Harga di sini = cadangan; harga resmi di tabel avatar_catalog. */
export type WearSlot = "head" | "face" | "body" | "item";
/** Slot toko: barang yang dipakai, atau "move" = gerakan yang dibeli (bukan dipakai). */
export type ShopSlot = WearSlot | "move";
export const WEAR_SLOTS: WearSlot[] = ["head", "face", "body", "item"];
export type Wear = Partial<Record<WearSlot, string>>;
export type Rarity = "biasa" | "langka" | "epik" | "legenda";
export const RARITY: Record<Rarity, { label: string; cls: string }> = {
  biasa: { label: "Biasa", cls: "bg-paper text-muted" },
  langka: { label: "Langka", cls: "bg-[#E3F0FB] text-[#2F6FA8]" },
  epik: { label: "Epik", cls: "bg-[#F1E6FA] text-[#7A3FA8]" },
  legenda: { label: "Legenda", cls: "bg-gold-soft text-[#8A6414]" },
};
export type ShopItem = { key: string; slot: ShopSlot; label: string; price: number; note: string; rarity: Rarity; limited?: { max: number; from?: string; until?: string; label: string } };
export const SLOT_LABEL: Record<ShopSlot, string> = { head: "Kepala", face: "Wajah", body: "Baju", item: "Barang bawaan", move: "Gerakan" };
export const SHOP_ITEMS: ShopItem[] = [
  { key: "peci", slot: "head", label: "Peci", price: 60, note: "Rapi dan khas Nusantara.", rarity: "biasa" },
  { key: "bros_bunga", slot: "head", label: "Bros bunga", price: 60, note: "Manis di rambut atau hijab.", rarity: "biasa" },
  { key: "topi_pet", slot: "head", label: "Topi pet", price: 90, note: "Gaya santai pengusaha muda.", rarity: "biasa" },
  { key: "topi_koki", slot: "head", label: "Topi koki", price: 120, note: "Untuk pejuang usaha kuliner.", rarity: "langka" },
  { key: "topi_wisuda", slot: "head", label: "Topi wisuda", price: 250, note: "Tanda rajin belajar.", rarity: "epik" },
  { key: "mahkota", slot: "head", label: "Mahkota emas", price: 500, note: "Untuk yang paling konsisten.", rarity: "legenda" },
  { key: "kacamata", slot: "face", label: "Kacamata bulat", price: 80, note: "Terlihat cerdas & fokus.", rarity: "biasa" },
  { key: "kacamata_hitam", slot: "face", label: "Kacamata hitam", price: 150, note: "Percaya diri maksimal.", rarity: "langka" },
  { key: "buku", slot: "item", label: "Buku", price: 60, note: "Teman belajar setiap hari.", rarity: "biasa" },
  { key: "celengan", slot: "item", label: "Celengan", price: 100, note: "Rajin menabung untuk mimpi.", rarity: "biasa" },
  { key: "tas", slot: "item", label: "Tas ransel", price: 120, note: "Siap berangkat mengejar mimpi.", rarity: "langka" },
  { key: "bunga_mawar", slot: "item", label: "Bunga mawar", price: 150, note: "Hadiah manis untuk teman.", rarity: "langka" },
  { key: "piala", slot: "item", label: "Piala", price: 350, note: "Juara di perjalananmu sendiri.", rarity: "epik" },
  { key: "bintang_perdana", slot: "item", label: "Bintang Perdana", price: 300, note: "Edisi perdana EClub, hanya sampai 31 Jan 2027.", rarity: "legenda", limited: { max: 1000, until: "2027-01-31", label: "Edisi Perdana" } },
  { key: "ketupat", slot: "item", label: "Ketupat Lebaran", price: 200, note: "Edisi Lebaran 2027.", rarity: "epik", limited: { max: 500, from: "2027-03-01", until: "2027-04-15", label: "Edisi Lebaran" } },
  { key: "bendera", slot: "item", label: "Bendera Merah Putih", price: 200, note: "Edisi 17 Agustus 2027.", rarity: "epik", limited: { max: 500, from: "2027-08-01", until: "2027-08-31", label: "Edisi Kemerdekaan" } },
  // Baju (Ridha, 14 Des 2026): gaya yang lagi tren, tanpa logo/merek klub atau brand mana pun.
  { key: "koko", slot: "body", label: "Baju koko", price: 100, note: "Bersih & rapi untuk hari istimewa.", rarity: "biasa" },
  { key: "hoodie", slot: "body", label: "Hoodie santai", price: 120, note: "Nyaman untuk kerja dari kafe.", rarity: "biasa" },
  { key: "batik", slot: "body", label: "Kemeja batik", price: 160, note: "Bangga pakai batik Nusantara.", rarity: "langka" },
  { key: "jersey_merah", slot: "body", label: "Jersey Merah No. 7", price: 180, note: "Gaya pemain bola kesayangan.", rarity: "langka" },
  { key: "jersey_merahputih", slot: "body", label: "Jersey Merah Putih No. 10", price: 220, note: "Dukung tim Merah Putih!", rarity: "epik" },
  { key: "jas", slot: "body", label: "Jas pengusaha", price: 260, note: "Siap presentasi ke investor.", rarity: "epik" },
  // Gerakan (dibeli sekali, tombolnya muncul di Taman Tumbuh).
  { key: "gerak_pantul", slot: "move", label: "Pantul-pantul", price: 100, note: "Melompat kecil berkali-kali.", rarity: "biasa" },
  { key: "gerak_moonwalk", slot: "move", label: "Jalan mundur", price: 150, note: "Meluncur mundur dengan gaya.", rarity: "langka" },
  { key: "gerak_gasing", slot: "move", label: "Putar gasing", price: 150, note: "Berputar cepat seperti gasing.", rarity: "langka" },
  { key: "gerak_juara", slot: "move", label: "Pose juara", price: 220, note: "Lompat tinggi lalu berpose menang.", rarity: "epik" },
];
/**
 * Barang yang cocok untuk member: peci & koko untuk avatar laki-laki, bros untuk perempuan, baju koko tidak untuk
 * yang memilih agama lain. Sisanya tetap bisa dibuka lewat "Tampilkan semua" (misalnya untuk hadiah).
 */
export const itemFits = (key: string, gender: Gender, islam: boolean) => !(gender === "P" ? ["peci", "koko"] : ["bros_bunga"]).includes(key) && (islam || key !== "koko");
export const isMove = (key: string) => key.startsWith("gerak_");

/** Album koleksi: lengkapi satu set → bonus poin sekali (game_claims kind set_<key>). */
export const SETS: { key: string; label: string; emoji: string; items: string[]; bonus: number }[] = [
  { key: "pelajar", label: "Set Pelajar", emoji: "🎓", items: ["buku", "tas", "kacamata", "topi_wisuda"], bonus: 50 },
  { key: "pengusaha", label: "Set Pengusaha", emoji: "💼", items: ["topi_pet", "celengan", "kacamata_hitam", "piala"], bonus: 50 },
  { key: "juara", label: "Set Juara", emoji: "🏆", items: ["mahkota", "piala", "bintang_perdana"], bonus: 50 },
  { key: "lebaran", label: "Set Lebaran", emoji: "🌙", items: ["peci", "koko", "ketupat"], bonus: 50 },
  { key: "sporty", label: "Set Sporty", emoji: "⚽", items: ["jersey_merah", "topi_pet", "gerak_pantul"], bonus: 50 },
  { key: "kantor", label: "Set Kantor", emoji: "🏢", items: ["jas", "kacamata", "celengan"], bonus: 50 },
];
const ITEM_KEYS = new Set(SHOP_ITEMS.map((i) => i.key));
export const itemOf = (key: string | undefined) => SHOP_ITEMS.find((i) => i.key === key);

function parseWear(raw: unknown): Wear {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Wear = {};
  for (const slot of WEAR_SLOTS) {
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
  // Avatar baru mulai tanpa hijab (Ridha, 13 Des 2026); hijab dibuka dengan poin (murah).
  P: [
    { key: "panjang", label: "Rambut panjang" },
    { key: "hijab", label: "Berhijab" },
    { key: "kuncir", label: "Kuncir" },
  ],
};

export const DEFAULT_NAME = "Tumbu";

export function defaultAvatar(gender: Gender | null): AvatarConfig {
  const g: Gender = gender ?? "L";
  return {
    gender: g,
    style: g === "P" ? "panjang" : "pendek",
    skin: SKINS[1],
    hair: HAIRS[0],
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

/**
 * Buka gaya pakai poin (semua paket, SQL 087): setiap gaya rambut/hijab & warna = satu "kunci" di avatar_items.
 * Pilihan bawaan gratis. Pilihan yang sudah tersimpan sebelum aturan ini tetap boleh dipakai.
 */
export type UnlockField = "style" | "skin" | "hair" | "outfit";
export function unlockKey(field: UnlockField, value: string, style: HairStyle): string {
  if (field === "style") return `style_${value}`;
  if (field === "skin") return `skin_${SKINS.indexOf(value)}`;
  if (field === "outfit") return `outfit_${OUTFITS.indexOf(value)}`;
  return style === "hijab" ? `hijab_${HIJABS.indexOf(value)}` : `hair_${HAIRS.indexOf(value)}`;
}
export const FREE_UNLOCKS = new Set(["style_pendek", "style_panjang", "skin_1", "hair_0", "hijab_0", "outfit_0", "outfit_1"]);
export function unlockPrice(key: string): number {
  if (FREE_UNLOCKS.has(key)) return 0;
  if (key === "style_hijab") return 20;
  if (key.startsWith("style_")) return 60;
  if (key.startsWith("skin_")) return 40;
  return 50;
}
/** Semua kunci gaya (untuk katalog SQL 087). */
export const UNLOCK_KEYS: string[] = [
  ...["pendek", "jambul", "panjang", "kuncir", "hijab"].map((s) => `style_${s}`),
  ...SKINS.map((_, i) => `skin_${i}`),
  ...HAIRS.map((_, i) => `hair_${i}`),
  ...HIJABS.map((_, i) => `hijab_${i}`),
  ...OUTFITS.map((_, i) => `outfit_${i}`),
];
/** Boleh dipakai? gratis, sudah dibuka, atau sama dengan yang sudah tersimpan. */
export function canUse(key: string, owned: Set<string>, savedKeys: Set<string>): boolean {
  return FREE_UNLOCKS.has(key) || owned.has(key) || savedKeys.has(key);
}
export function keysOf(a: AvatarConfig): Set<string> {
  return new Set([unlockKey("style", a.style, a.style), unlockKey("skin", a.skin, a.style), unlockKey("hair", a.hair, a.style), unlockKey("outfit", a.outfit, a.style)]);
}

/** 4 "makanan" harian = 4 jenis laporan harian di Hari ini. */
export const FOODS = [
  { key: "rencana", emoji: "🍚", label: "Tugas" },
  { key: "kebiasaan", emoji: "🥗", label: "Kebiasaan" },
  { key: "syukur", emoji: "🍎", label: "Syukur" },
  { key: "uang", emoji: "🥛", label: "Uang" },
] as const;
export type FoodKey = (typeof FOODS)[number]["key"];
export type Feed = Record<FoodKey, boolean>;

/**
 * "Camilan" = aktivitas lain di EClub (Ridha, 27 Des 2026, SQL 147 tumbu_feeds). Satu jenis dihitung sekali sehari.
 * Sejak 31 Des 2026 (SQL 166) kerja & bisnis menjadi Tugas, ibadah menjadi Kebiasaan, jadi tidak ada lagi di sini (tidak dobel).
 * points = poinnya diambil di Taman. Yang false poinnya sudah masuk dari tempat lain (Ikhtiar Langit, Al-Qur'an, Diary), jadi tidak dobel.
 */
export const SNACKS = [
  { key: "belajar", emoji: "🍇", label: "Belajar", href: "/learn", points: true },
  { key: "mimpi", emoji: "🍰", label: "Langkah mimpi", href: "/goals", points: true },
  { key: "cerita", emoji: "🍵", label: "Diary & cerita", href: "/diary", points: false },
] as const;
export type SnackKey = (typeof SNACKS)[number]["key"];
export const isSnack = (k: string): k is SnackKey => SNACKS.some((s) => s.key === k);
/**
 * Makanan yang sudah disuapkan dan yang masih menunggu (SQL 166, Ridha 31 Des 2026: "aku tidak merasa kasih makan").
 * Laporan yang terisi hanya menyiapkan makanan. today = sudah disuapkan untuk hari ini. waiting = siap disuapkan (hari ini dan 2 hari sebelumnya).
 */
export type MealKey = FoodKey | SnackKey;
export type Meals = { today: MealKey[]; waiting: { day: string; kind: MealKey }[] };
export const MEAL_DAYS = 2;

/**
 * Uang yang tercatat otomatis dari pekerjaan lain. Mulai 1 Jan 2027 tidak mengisi "Uang", karena kerjanya sudah mengisi "Tugas"
 * (satu pekerjaan = satu makanan). WAJIB sama dengan daily_reports di SQL 169.
 */
export const AUTO_MONEY = ["kasir", "task", "stok"];
export const AUTO_MONEY_FROM = "2027-01-01";
export const ownMoney = (t: { tx_date: string; source?: string | null }) => t.tx_date < AUTO_MONEY_FROM || !AUTO_MONEY.includes(t.source ?? "manual");

/** Asal satu makanan (SQL 169 tumbu_sources). */
export type FoodSource = { day: string; kind: MealKey; src: string; note: string | null; at: string | null };
const SRC: Record<string, string> = {
  rencana: "Rencana", kebiasaan: "Kebiasaan", tantangan: "Tantangan", syukur: "Syukur yang kamu tulis", uang: "Catatan uang",
  uang_rapi: "Uang hari lain, tabungan, atau saldo yang dirapikan", uang_nihil: "Ditandai tidak ada uang masuk atau keluar",
  kerja: "Pekerjaan di Aktivitas", kerja_tugas: "Tugas selesai atau di-ACC", kerja_poin: "Poin tugas selesai", kerja_waktu: "Timer kerja", kerja_rapat: "Rapat ditutup",
  kerja_acara: "Acara dibuat", kerja_pengingat: "Pengingat dibereskan", kerja_uang: "ACC laporan uang tim",
  bisnis: "Kegiatan bisnis", bisnis_jual: "Jualan di kasir", bisnis_pesanan: "Pesanan diproses", bisnis_produksi: "Produksi selesai", bisnis_stok: "Stok diisi",
  bisnis_produk: "Produk baru", bisnis_kabar: "Kabar toko", bisnis_gaji: "Gaji dibayar", bisnis_shift: "Mulai shift",
  ibadah: "Ikhtiar Langit", ibadah_amalan: "Ikhtiar Langit", ibadah_amalanku: "Amalanku", ibadah_quran: "Baca Al-Qur'an",
  belajar: "Belajar", belajar_kelas: "Pelajaran selesai", belajar_tes: "Tes selesai", belajar_roda: "Business Skills", belajar_cv: "Isi CV",
  mimpi: "Langkah mimpi", mimpi_langkah: "Langkah mimpi selesai", mimpi_dana: "Tabungan mimpi bertambah", mimpi_baru: "Mimpi baru",
  cerita: "Diary dan cerita", cerita_diary: "Diary", cerita_momen: "Linimasa", cerita_balas: "Balasan di Linimasa", cerita_diskusi: "Ruang diskusi", cerita_komentar: "Komentar di diskusi",
};
/** "Kebiasaan: Sholat Subuh" atau "Jualan di kasir, 07.40". */
export function sourceText(s: FoodSource): string {
  const jam = s.at ? new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(s.at)) : "";
  return `${SRC[s.src] ?? "Kegiatanmu"}${s.note ? `: ${s.note}` : ""}${jam ? `, ${jam}` : ""}`;
}

/** Tombol makanan langsung ke isiannya (Ridha, 14 Des 2026); lihat FoodFocus. */
export const FOOD_HREF: Record<FoodKey, string> = { rencana: "/today?isi=rencana", kebiasaan: "/today?isi=kebiasaan", syukur: "/kebiasaan?isi=syukur", uang: "/today?isi=uang" };

/** Jumlah suapan hari ini sebelum SQL 166: laporan + camilan, kenyang di 4. */
export const fedOf = (feed: Feed, snacks: SnackKey[] = []) => Math.min(4, FOODS.filter((f) => feed[f.key]).length + snacks.length);

/** Suasana hati dari jumlah suapan hari ini (fedOf), jam (WIB), dan lama tidak mengisi. */
export function moodOf(fed: number, hour: number, daysAway: number | null): Mood {
  if (fed === 0 && daysAway !== null && daysAway >= 3) return "kangen";
  // Ekspresi naik bertahap (Ridha, 14 Des 2026): paling girang saat 4 suapan (laporan atau camilan).
  if (fed >= 4) return "girang";
  if (fed >= 2) return "senang";
  if (fed === 1) return "ceria";
  if (hour < 11) return "ceria";
  if (hour < 17) return "lapar";
  if (hour < 21) return "sedih";
  return "lesu";
}

/**
 * Kalimat avatar di gelembung Taman. Sapaan waktu memakai greetOf (WIB) yang sama dengan judul halaman,
 * jadi tidak mungkin "Selamat pagi" di malam hari (Ridha, 14 Des 2026). fed = jumlah makan hari ini.
 */
export function moodLine(m: Mood, name: string, first: string, hour: number, fed = 0): string {
  const hi = first ? `${greetOf(hour)}, ${first}!` : `${greetOf(hour)}!`;
  switch (m) {
    case "girang":
      return `Kenyang dan bahagia! Terima kasih${first ? `, ${first}` : ""}. Kita makin dekat ke mimpimu ✨`;
    case "senang":
      return `Enak! Sedikit lagi ya, biar ${name} makin semangat.`;
    case "ceria":
      if (fed >= 1) return `${hi} Terima kasih suapannya, ${name} jadi ceria. Tinggal ${4 - fed} suapan lagi biar kenyang 😊`;
      if (hour < 4) return `${hi} Sudah lewat tengah malam. Istirahat dulu ya, pagi nanti kita isi laporan bersama 😴`;
      return `${hi} Hari baru, semangat baru. Sarapanku dari tugas dan kebiasaanmu ya 😊`;
    case "lapar":
      return `${name} mulai lapar nih. Ketuk satu makanan, lihat apa yang belum selesai, lalu kerjakan satu per satu, yuk.`;
    case "sedih":
      return `Hari ini ${name} belum makan... Selesaikan satu daftar saja, ${name} langsung ceria lagi.`;
    case "lesu":
      return `Sudah malam, ${name} lemas. Satu daftar lagi sebelum tidur? Besok pagi kita mulai segar lagi.`;
    case "kangen":
      return `${first ? `${first}, ` : ""}${name} kangen! Tidak apa-apa sempat berhenti. Yuk mulai lagi dari yang kecil.`;
  }
}

/** Ada makanan yang belum disuapkan: avatar yang meminta (menggantikan moodLine). */
export function waitLine(first: string, n: number, fed: number): string {
  if (fed >= 4) return "Masih ada makanan yang menunggu. Suapi aku lagi, ya 😋";
  return `${first ? `${first}, ` : ""}${n > 1 ? `${n} makananku` : "makananku"} sudah siap. Suapi aku dong 😋`.replace(/^m/, "M");
}

/** Jam sekarang di WIB (0-23). */
export function hourJakarta(d = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(d)) % 24;
}

/** Waktu hari untuk warna langit panggung avatar. */
export function skyOf(hour: number): "pagi" | "siang" | "sore" | "malam" {
  // Batas jam sama dengan sapaan greetOf (lib/format), supaya langit dan "Selamat …" selalu cocok.
  if (hour >= 4 && hour < 11) return "pagi";
  if (hour >= 11 && hour < 15) return "siang";
  if (hour >= 15 && hour < 18) return "sore";
  return "malam";
}
