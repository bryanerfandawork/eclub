/**
 * Paket produk / bundling (SQL 143). Paket tidak punya stok sendiri: sisa, modal, dan harga normalnya dihitung dari isinya setiap kali dibaca.
 * Hitungan yang sama untuk pembeli ada di view shop_products_public. Ubah keduanya bila rumusnya berubah.
 */
import type { ShopProduct } from "./shop";

export type BundleItem = { id: string; qty: number };
/** Saran paket dari Pro AI (/api/ai/paket). */
export type BundleIdea = { name: string; items: BundleItem[]; price: number; reason: string };
export const MAX_BUNDLE = 20;

export const isBundle = (p: Pick<ShopProduct, "bundle" | "parts">) => !!(p.bundle?.length || p.parts?.length);
/** Ada isi yang sudah dihapus atau berubah jadi bervarian: paket tidak bisa dijual sampai isinya diperbarui. */
export const bundleBroken = (p: Pick<ShopProduct, "bundle" | "parts">) => !!p.bundle?.length && !p.parts?.length;
/** Selisih harga paket dengan harga isinya bila dibeli satuan. */
export const bundleSaving = (p: Pick<ShopProduct, "bundle" | "parts" | "price" | "compare_price">) => (isBundle(p) ? Math.max(0, Number(p.compare_price ?? 0) - p.price) : 0);

/** Angka paket dari isinya. stock null = tidak ada isi yang stoknya dipantau. */
export function bundleMath(items: BundleItem[], find: (id: string) => ShopProduct | undefined) {
  const got = items.map((b) => ({ p: find(b.id), qty: Number(b.qty) }));
  const ok = got.length > 0 && got.every((x) => x.p && !x.p.has_variants && !x.p.bundle?.length);
  const units = got.filter((x): x is { p: ShopProduct; qty: number } => !!x.p);
  const tracked = units.filter((x) => x.p.track_stock);
  // Isi yang paling cepat habis menentukan sisa paket.
  const caps = tracked.map((x) => ({ name: x.p.name, n: Math.max(0, Math.floor(Math.round((Number(x.p.stock ?? 0) / x.qty) * 1e6) / 1e6)) })).sort((a, b) => a.n - b.n);
  return {
    ok,
    parts: units.map((x) => ({ id: x.p.id, name: x.p.name, qty: x.qty })),
    normal: Math.round(units.reduce((n, x) => n + x.p.price * x.qty, 0)),
    cost: Math.round(units.reduce((n, x) => n + Number(x.p.cost ?? 0) * x.qty, 0)),
    noCost: units.filter((x) => !Number(x.p.cost ?? 0)).map((x) => x.p.name),
    stock: caps.length ? caps[0].n : null,
    limit: caps[0]?.name ?? null,
  };
}

/** Isi angka paket pada baris database milik toko. Baris dari halaman umum (tanpa kolom bundle) sudah lengkap. */
export function fillBundles(rows: ShopProduct[]): ShopProduct[] {
  if (!rows.some((r) => r.bundle?.length)) return rows;
  const by = new Map(rows.map((r) => [r.id, r]));
  return rows.map((r) => {
    if (!r.bundle?.length) return r;
    const m = bundleMath(r.bundle, (id) => by.get(id));
    if (!m.ok) return { ...r, available: false, parts: [], cost: 0, compare_price: null, track_stock: true, stock: 0 };
    return { ...r, parts: m.parts, cost: m.cost, compare_price: m.normal > r.price ? m.normal : null, track_stock: m.stock !== null, stock: m.stock ?? 0 };
  });
}

/** Barang yang stoknya kurang untuk isi keranjang ini. Paket dan barang satuan memakai stok yang sama, jadi dihitung bersama. */
export function shortStock(cart: { id: string | null; qty: number }[], find: (id: string) => ShopProduct | undefined): Map<string, { name: string; stock: number }> {
  const need = new Map<string, number>();
  const unitsOf = (id: string | null) => { const p = id ? find(id) : undefined; return !p ? [] : p.bundle?.length ? p.bundle : [{ id: p.id, qty: 1 }]; };
  for (const l of cart) for (const u of unitsOf(l.id)) need.set(u.id, (need.get(u.id) ?? 0) + u.qty * l.qty);
  const out = new Map<string, { name: string; stock: number }>();
  for (const l of cart)
    for (const u of unitsOf(l.id)) {
      const p = find(u.id);
      if (l.id && p?.track_stock && (need.get(u.id) ?? 0) > Number(p.stock ?? 0) && !out.has(l.id)) out.set(l.id, { name: p.name, stock: Number(p.stock ?? 0) });
    }
  return out;
}
