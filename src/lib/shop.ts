import type { PosSettings } from "./shift";
/** Etalase Bisnis (SQL 056): tipe & fungsi bantu yang dipakai di server maupun browser. */

export type ShopLinks = { instagram?: string; tiktok?: string; shopee?: string; tokopedia?: string; website?: string; facebook?: string; youtube?: string; x?: string };

export type Shop = {
  id: string;
  owner_id: string;
  slug: string;
  name: string;
  tagline: string | null;
  about: string | null;
  category: string;
  logo_url: string | null;
  cover_url: string | null;
  whatsapp: string | null;
  address: string | null;
  maps_url: string | null;
  province: string | null;
  regency: string | null;
  hours: string | null;
  links: ShopLinks;
  theme: string;
  disc_free: number;
  disc_plus: number;
  disc_pro: number;
  pocket_id: string | null;
  dream_id: string | null;
  workspace_id: string | null;
  published: boolean;
  views: number;
  created_at: string;
  updated_at: string;
  /** SQL 107: bisnis terhubung. */
  managed_only?: boolean;
  legal_form?: string;
  legal_year?: number | null;
  tax_rate?: number | null;
  split?: unknown;
  permits?: Record<string, { done?: boolean; no?: string }>;
  auto_produce?: boolean;
  /** SQL 152: tetap menerima pesanan online walau stok habis. */
  sell_empty?: boolean;
  alert_channels?: string[];
  /** SQL 133: profil lengkap (baca lewat normProfile di shop-profile.ts). */
  profile?: unknown;
  /** SQL 135: pengaturan Kasir. */
  pos?: PosSettings;
};

export type ShopProduct = {
  id: string;
  shop_id: string;
  name: string;
  description: string | null;
  price: number;
  compare_price: number | null;
  unit: string | null;
  photos: string[];
  fin_product_id: string | null;
  available: boolean;
  featured: boolean;
  sort: number;
  /** SQL 057: modal per item, stok, tampil online. */
  sku?: string | null;
  cost?: number;
  track_stock?: boolean;
  stock?: number;
  min_stock?: number;
  online?: boolean;
  /** SQL 107: resep bahan → HPP, dibuat sendiri (produksi), jumlah produksi usulan. */
  recipe?: { lines?: { m: string | null; name: string; qty: number; unit: string; cost: number }[]; yield?: number; overhead?: number; perUnit?: number; hpp?: number };
  produced?: boolean;
  reorder_qty?: number;
  /** SQL 133: kelompok produk / menu di etalase. */
  section?: string | null;
  /** SQL 138: varian. Induk (has_variants) tidak dijual langsung; tiap varian adalah produk sendiri dengan parent_id. */
  parent_id?: string | null;
  has_variants?: boolean;
  options?: { name: string; values: string[] }[];
  ptype?: string | null;
  price_max?: number | null;
  variant_values?: string[];
  variant_on?: boolean;
  /** Jumlah terbanyak yang bisa dipesan di toko online (orderMax), bukan kolom database. Kosong = tanpa batas. */
  order_max?: number;
  /** Diisi oleh groupProducts (lib/variants.ts), bukan kolom database. */
  variants?: ShopProduct[];
  /** SQL 143: paket. Isinya id produk, varian, atau produk induk bervarian (ukurannya dipilih saat dijual, SQL 155). Stok, modal, dan harga normal paket dihitung dari isi (lib/bundles.ts), tidak pernah disimpan. */
  bundle?: { id: string; qty: number }[];
  /** Isi paket beserta namanya. Halaman umum menerimanya dari view shop_products_public. */
  parts?: BundlePart[];
};
export type BundlePart = { id: string; name: string; qty: number; /** Di pesanan: produk induk dari ukuran yang dipilih (SQL 155). */ of?: string; /** Di daftar produk: isi ini bervarian, ukurannya dipilih saat paket dijual. */ options?: { name: string; values: string[] }[]; choices?: BundleChoice[] };
export type BundleChoice = { id: string; name: string; variant_values: string[]; track_stock: boolean; stock: number };

export type OrderItem = { id: string; name: string; price: number; qty: number; cost?: number; /** Catatan pembeli untuk barang ini, mis. nama & nomor jersey. Satu baris = satu barang (SQL 144). */ note?: string; /** Isi paket saat dipesan (SQL 143), diisi database. */ parts?: BundlePart[]; /** Ukuran yang dipilih untuk isi paket (SQL 155). Hanya dikirim, tidak disimpan. */ pick?: { id: string; qty: number }[] };
export type OrderStatus = "new" | "process" | "sent" | "done" | "cancel";

export type ShopOrder = {
  id: string;
  code: string;
  shop_id: string;
  buyer_id: string | null;
  buyer_name: string;
  buyer_wa: string | null;
  buyer_address: string | null;
  note: string | null;
  items: OrderItem[];
  subtotal: number;
  discount_pct: number;
  discount: number;
  total: number;
  buyer_tier: string | null;
  buyer_member_no: string | null;
  member_code?: string | null;
  /** SQL 057 */
  channel?: "online" | "pos";
  customer_id?: string | null;
  /** SQL 159: nama / nomor sebelum dibetulkan. */
  buyer_log?: { at: string; by: string | null; name: string; wa: string | null }[];
  cost_total?: number;
  extra_discount?: number;
  paid?: number | null;
  stock_done?: boolean;
  /** SQL 135 */
  cashier_id?: string | null;
  updated_at?: string;
  cashier_name?: string | null;
  shift_id?: string | null;
  shift_name?: string | null;
  status: OrderStatus;
  pocket_id: string | null;
  tx_id: string | null;
  done_at: string | null;
  created_at: string;
};

export const STATUS: Record<OrderStatus, { label: string; tone: string; dot: string }> = {
  new: { label: "Baru", tone: "bg-brand text-white", dot: "bg-brand" },
  process: { label: "Diproses", tone: "bg-gold-soft text-brand-deep", dot: "bg-gold" },
  sent: { label: "Dikirim", tone: "bg-sky-100 text-sky-800", dot: "bg-sky-500" },
  done: { label: "Selesai", tone: "bg-success/10 text-success", dot: "bg-success" },
  cancel: { label: "Batal", tone: "bg-paper text-muted", dot: "bg-muted" },
};
export const STATUS_FLOW: OrderStatus[] = ["new", "process", "sent", "done"];

/**
 * Kategori toko. Kunci (key) tersimpan di shops.category dan profil: jangan diubah atau dihapus, cukup ditambah.
 * like = kategori induk untuk checklist izin usaha (lib/biz-connect).
 */
export type ShopCategory = { key: string; label: string; emoji: string; like?: string };
export const CATEGORY_GROUPS: { label: string; items: ShopCategory[] }[] = [
  {
    label: "Makanan & minuman",
    items: [
      { key: "makanan", label: "Makanan & minuman", emoji: "🍱" },
      { key: "kopi", label: "Kafe, kopi & minuman", emoji: "☕", like: "makanan" },
      { key: "kue", label: "Kue, roti & camilan", emoji: "🧁", like: "makanan" },
      { key: "katering", label: "Katering & nasi kotak", emoji: "🍛", like: "makanan" },
      { key: "beku", label: "Makanan beku & bahan masak", emoji: "🥩", like: "makanan" },
      { key: "sembako", label: "Sembako & warung", emoji: "🛒", like: "makanan" },
    ],
  },
  {
    label: "Pakaian & aksesori",
    items: [
      { key: "fashion", label: "Fashion & pakaian", emoji: "👚" },
      { key: "jersey", label: "Jersey & pakaian olahraga", emoji: "🎽", like: "fashion" },
      { key: "hijab", label: "Hijab & busana muslim", emoji: "🧕", like: "fashion" },
      { key: "konveksi", label: "Kaos, seragam & konveksi", emoji: "👕", like: "fashion" },
      { key: "batik", label: "Batik, kain & jahit", emoji: "🧵", like: "fashion" },
      { key: "sepatu", label: "Sepatu & sandal", emoji: "👟", like: "fashion" },
      { key: "tas", label: "Tas & dompet", emoji: "👜", like: "fashion" },
      { key: "aksesori", label: "Aksesori & perhiasan", emoji: "💍", like: "fashion" },
    ],
  },
  {
    label: "Olahraga, hobi & anak",
    items: [
      { key: "olahraga", label: "Alat olahraga & outdoor", emoji: "⚽", like: "lainnya" },
      { key: "bayi", label: "Perlengkapan bayi & anak", emoji: "🍼", like: "rumah" },
      { key: "mainan", label: "Mainan & hobi", emoji: "🧸", like: "rumah" },
      { key: "buku", label: "Buku & alat tulis", emoji: "✏️", like: "lainnya" },
      { key: "musik", label: "Alat musik", emoji: "🎸", like: "lainnya" },
      { key: "hewan", label: "Hewan peliharaan", emoji: "🐾", like: "lainnya" },
    ],
  },
  {
    label: "Kecantikan & kesehatan",
    items: [
      { key: "kecantikan", label: "Kecantikan & perawatan", emoji: "💄" },
      { key: "salon", label: "Salon, barbershop & spa", emoji: "💈", like: "jasa" },
      { key: "kesehatan", label: "Kesehatan & herbal", emoji: "🌿" },
    ],
  },
  {
    label: "Rumah & elektronik",
    items: [
      { key: "rumah", label: "Rumah & dekorasi", emoji: "🏡" },
      { key: "mebel", label: "Mebel & furnitur", emoji: "🛋️", like: "rumah" },
      { key: "bangunan", label: "Bahan bangunan & perkakas", emoji: "🧱", like: "rumah" },
      { key: "elektronik", label: "HP & elektronik", emoji: "📱", like: "rumah" },
      { key: "tanaman", label: "Tanaman & taman", emoji: "🪴", like: "pertanian" },
    ],
  },
  {
    label: "Hadiah & kerajinan",
    items: [
      { key: "kerajinan", label: "Kerajinan & oleh-oleh", emoji: "🧺" },
      { key: "hadiah", label: "Kado, hampers & bunga", emoji: "🎁", like: "kerajinan" },
    ],
  },
  {
    label: "Jasa",
    items: [
      { key: "jasa", label: "Jasa & layanan", emoji: "🛠️" },
      { key: "percetakan", label: "Percetakan & desain", emoji: "🖨️", like: "jasa" },
      { key: "foto", label: "Foto & video", emoji: "📸", like: "jasa" },
      { key: "acara", label: "Acara, dekorasi & pernikahan", emoji: "🎉", like: "jasa" },
      { key: "laundry", label: "Laundry & kebersihan", emoji: "🫧", like: "jasa" },
      { key: "servis", label: "Servis & perbaikan", emoji: "🔧", like: "jasa" },
      { key: "wisata", label: "Wisata, umroh & penginapan", emoji: "🧳", like: "jasa" },
      { key: "antar", label: "Antar barang & sewa kendaraan", emoji: "🚚", like: "jasa" },
      { key: "properti", label: "Properti & kos", emoji: "🏘️", like: "jasa" },
      { key: "edukasi", label: "Edukasi & kursus", emoji: "📚" },
      { key: "digital", label: "Produk digital", emoji: "💻" },
    ],
  },
  {
    label: "Lainnya",
    items: [
      { key: "pertanian", label: "Pertanian & peternakan", emoji: "🌾" },
      { key: "perikanan", label: "Perikanan & hasil laut", emoji: "🐟", like: "pertanian" },
      { key: "otomotif", label: "Otomotif", emoji: "🛵" },
      { key: "lainnya", label: "Lainnya", emoji: "🛍️" },
    ],
  },
];
export const SHOP_CATEGORIES: ShopCategory[] = CATEGORY_GROUPS.flatMap((g) => g.items);
const OTHER = SHOP_CATEGORIES[SHOP_CATEGORIES.length - 1];
export const categoryInfo = (k: string) => SHOP_CATEGORIES.find((c) => c.key === k) ?? OTHER;

export const TIER_LABEL: Record<string, string> = { free: "Member Gratis", plus: "Member Plus", pro: "Member Pro AI" };

/** Diskon untuk tingkat member tertentu (0 bila bukan member). */
export function discFor(shop: Pick<Shop, "disc_free" | "disc_plus" | "disc_pro">, tier: string | null): number {
  if (tier === "pro") return Number(shop.disc_pro) || 0;
  if (tier === "plus") return Number(shop.disc_plus) || 0;
  if (tier === "free") return Number(shop.disc_free) || 0;
  return 0;
}
export const maxDisc = (s: Pick<Shop, "disc_free" | "disc_plus" | "disc_pro">) => Math.max(Number(s.disc_free) || 0, Number(s.disc_plus) || 0, Number(s.disc_pro) || 0);
export const priceAfter = (price: number, pct: number) => price - Math.floor((price * pct) / 100);
export const pctLabel = (n: number) => `${Number(n).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

/** Nomor WA ke format 62xxxx. */
export function normWa(v: string | null | undefined): string | null {
  const n = String(v ?? "").replace(/[^\d]/g, "").replace(/^0/, "62").replace(/^8/, "628");
  return /^62\d{8,13}$/.test(n) ? n : null;
}

/** 62812xxx ditulis 0812xxx, seperti yang biasa diketik. */
export const localWa = (v: string | null | undefined) => String(v ?? "").replace(/^62/, "0");

export function slugify(v: string): string {
  return v
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .replace(/[_\s]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30);
}
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,29}$/;
export const RESERVED_SLUGS = ["admin", "eclub", "toko", "etalase", "bisnis", "api", "baru", "semua"];

/** "2x Kopi, 1x Gula" */
/** Batas huruf catatan per barang (SQL 144). */
export const ITEM_NOTE_MAX = 500;
/** Catatan barang per baris, tanpa baris kosong. */
export const noteLines = (note?: string | null) => (note ?? "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
/** Catatan barang dalam satu kalimat: "10 Budi; 7 Andi". */
export const noteText = (note?: string | null) => noteLines(note).join("; ");
export const partsText = (parts: BundlePart[]) => parts.map((x) => `${qtyLabel(Number(x.qty))}x ${x.name}`).join(", ");

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

/** Pesan WhatsApp yang rapi untuk penjual. */
export function orderWaText(o: { code: string; shop: string; name: string; items: OrderItem[]; subtotal: number; discount: number; pct: number; total: number; address?: string | null; note?: string | null; memberNo?: string | null; tier?: string | null; promo?: string | null; promoName?: string | null; link?: string }) {
  const lines = [
    `Halo *${o.shop}*, saya mau pesan 🙏`,
    ``,
    ...o.items.flatMap((i) => [`• ${i.qty}x ${i.name} — ${rp(i.price * i.qty)}`, ...(i.parts?.length ? [`   Isi: ${partsText(i.parts)}`] : []), ...(i.note ? [`   Catatan: ${noteText(i.note)}`] : [])]),
    ``,
    `Subtotal: ${rp(o.subtotal)}`,
    ...(o.discount > 0 ? [`Diskon ${o.tier ? TIER_LABEL[o.tier] ?? "member" : "member"} ${pctLabel(o.pct)}: -${rp(o.discount)}`] : []),
    `*Total: ${rp(o.total)}*`,
    ``,
    `Nama: ${o.name}`,
    ...(o.address ? [`Alamat: ${o.address}`] : []),
    ...(o.note ? [`Catatan: ${o.note}`] : []),
    ...(o.promo ? [`Kode diskon member: ${o.promo}${o.promoName ? ` (a.n. ${o.promoName}, ${o.memberNo ?? ""})` : ""}`] : o.memberNo ? [`No. Member EClub: ${o.memberNo}`] : []),
    `Kode pesanan: #${o.code}`,
    ...(o.link ? [``, `Lihat pesanan: ${o.link}`] : []),
  ];
  return lines.join("\n");
}

export const shopPath = (slug: string) => `/toko/${slug}`;
/** Link pembeli untuk menilai pesanannya (SQL 133). */
export const reviewPath = (slug: string, code: string) => `/toko/${slug}?ulasan=${encodeURIComponent(code)}#ulasan`;

/** Warna tema etalase. */
export const THEMES: Record<string, { name: string; a: string; b: string; accent: string }> = {
  maroon: { name: "Marun", a: "#8b2220", b: "#4d1110", accent: "#c6a15b" },
  gold: { name: "Emas", a: "#b98a3e", b: "#5c3d12", accent: "#fff3d6" },
  forest: { name: "Hijau", a: "#2f7d5b", b: "#123a2a", accent: "#f2d38a" },
  ocean: { name: "Biru", a: "#1f5f9e", b: "#0d2a4a", accent: "#ffd27a" },
  charcoal: { name: "Hitam", a: "#3a3436", b: "#151213", accent: "#c6a15b" },
};
export const themeOf = (k: string | null | undefined) => THEMES[k ?? ""] ?? THEMES.maroon;

/** Produk tampil di etalase online? (SQL 057: produk "khusus kasir" disembunyikan dari umum.) */
export const isOnline = (p: Pick<ShopProduct, "available" | "online">) => p.available && p.online !== false;
/** Stok menipis (hanya produk yang dipantau stoknya). Paket tidak dihitung: yang perlu dibeli adalah isinya. */
export const lowStock = (p: Pick<ShopProduct, "track_stock" | "stock" | "min_stock" | "bundle">) => !!p.track_stock && !p.bundle?.length && Number(p.stock ?? 0) <= Number(p.min_stock ?? 0);
export const qtyLabel = (n: number) => (Number.isInteger(n) ? n.toLocaleString("id-ID") : n.toLocaleString("id-ID", { maximumFractionDigits: 2 }));

export type ShopCustomer = {
  id: string;
  name: string;
  wa: string | null;
  member_id: string | null;
  member_no: string | null;
  member_tier: string | null;
  note: string | null;
  visits: number;
  total_spent: number;
  last_at: string | null;
  created_at: string;
};

export type StockMove = { id: string; product_id: string | null; kind: "buy" | "sale" | "adjust" | "cancel" | "produce"; qty: number; unit_cost: number; total: number; order_id: string | null; note: string | null; created_at: string };
export const MOVE_LABEL: Record<StockMove["kind"], string> = { buy: "Belanja stok", sale: "Terjual", adjust: "Penyesuaian", cancel: "Batal", produce: "Hasil produksi" };

/**
 * Jumlah terbanyak yang bisa dipesan di toko online. Barang yang stoknya dipantau dibatasi sisa stok, kecuali penjual memilih
 * tetap menerima pesanan (shops.sell_empty). Isi paket selalu dibatasi. Sebelum SQL 152 (sell_empty kosong): hanya paket.
 */
export function withOrderMax(p: ShopProduct, sellEmpty: boolean | undefined): ShopProduct {
  if (p.has_variants) {
    const variants = p.variants?.map((v) => withOrderMax(v, sellEmpty));
    const on = (variants ?? []).filter((v) => v.available);
    return { ...p, variants, order_max: on.length && on.every((v) => v.order_max === 0) ? 0 : undefined };
  }
  const limited = !!p.track_stock && (sellEmpty === false || !!p.bundle?.length || !!p.parts?.length);
  return limited ? { ...p, order_max: Math.max(0, Math.floor(Number(p.stock ?? 0))) } : p;
}
