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
  alert_channels?: string[];
  /** SQL 133: profil lengkap (baca lewat normProfile di shop-profile.ts). */
  profile?: unknown;
  /** SQL 135: pengaturan Kasir. */
  pos?: { require_shift?: boolean; paper?: 58 | 80; footer?: string };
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
};

export type OrderItem = { id: string; name: string; price: number; qty: number; cost?: number };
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
  cost_total?: number;
  extra_discount?: number;
  paid?: number | null;
  stock_done?: boolean;
  /** SQL 135 */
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

export const SHOP_CATEGORIES: { key: string; label: string; emoji: string }[] = [
  { key: "makanan", label: "Makanan & minuman", emoji: "🍱" },
  { key: "fashion", label: "Fashion & hijab", emoji: "👗" },
  { key: "kecantikan", label: "Kecantikan & perawatan", emoji: "💄" },
  { key: "kesehatan", label: "Kesehatan & herbal", emoji: "🌿" },
  { key: "rumah", label: "Rumah & dekorasi", emoji: "🏡" },
  { key: "kerajinan", label: "Kerajinan & oleh-oleh", emoji: "🧺" },
  { key: "jasa", label: "Jasa & layanan", emoji: "🛠️" },
  { key: "edukasi", label: "Edukasi & kursus", emoji: "📚" },
  { key: "digital", label: "Produk digital", emoji: "💻" },
  { key: "pertanian", label: "Pertanian & peternakan", emoji: "🌾" },
  { key: "otomotif", label: "Otomotif", emoji: "🛵" },
  { key: "lainnya", label: "Lainnya", emoji: "🛍️" },
];
export const categoryInfo = (k: string) => SHOP_CATEGORIES.find((c) => c.key === k) ?? SHOP_CATEGORIES[SHOP_CATEGORIES.length - 1];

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

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

/** Pesan WhatsApp yang rapi untuk penjual. */
export function orderWaText(o: { code: string; shop: string; name: string; items: OrderItem[]; subtotal: number; discount: number; pct: number; total: number; address?: string | null; note?: string | null; memberNo?: string | null; tier?: string | null; promo?: string | null; promoName?: string | null; link?: string }) {
  const lines = [
    `Halo *${o.shop}*, saya mau pesan 🙏`,
    ``,
    ...o.items.map((i) => `• ${i.qty}x ${i.name} — ${rp(i.price * i.qty)}`),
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
/** Stok menipis (hanya produk yang dipantau stoknya). */
export const lowStock = (p: Pick<ShopProduct, "track_stock" | "stock" | "min_stock">) => !!p.track_stock && Number(p.stock ?? 0) <= Number(p.min_stock ?? 0);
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

/** Teks struk untuk dibagikan lewat WhatsApp. */
export function receiptText(o: { shop: string; code: string; date: string; items: OrderItem[]; subtotal: number; discountPct: number; memberDisc: number; extra: number; total: number; paid?: number | null; pocket?: string | null; member?: string | null; /** Sisa yang belum dibayar. */ left?: number; /** Link ulasan (SQL 133). */ review?: string | null }) {
  const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
  const lines = [
    `*${o.shop}*`,
    `Struk #${o.code} · ${o.date}`,
    "",
    ...o.items.map((i) => `${qtyLabel(i.qty)}x ${i.name}  ${rp(i.price * i.qty)}`),
    "",
    `Subtotal: ${rp(o.subtotal)}`,
  ];
  if (o.memberDisc > 0) lines.push(`Diskon member${o.member ? ` (${o.member})` : ""} ${o.discountPct}%: -${rp(o.memberDisc)}`);
  if (o.extra > 0) lines.push(`Potongan: -${rp(o.extra)}`);
  lines.push(`*Total: ${rp(o.total)}*`);
  if (o.paid && o.paid > o.total) lines.push(`Dibayar: ${rp(o.paid)} · Kembali: ${rp(o.paid - o.total)}`);
  if (o.left) lines.push(`Sudah dibayar: ${rp(o.total - o.left)}`, `*Sisa: ${rp(o.left)}*`);
  if (o.pocket) lines.push(`Bayar via: ${o.pocket}`);
  if (o.review) lines.push("", `Puas belanjanya? Beri bintang di sini: ${o.review}`);
  lines.push("", "Terima kasih 🙏");
  return lines.join("\n");
}
