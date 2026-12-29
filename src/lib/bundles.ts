/**
 * Paket produk / bundling (SQL 143). Isi boleh produk bervarian: ukurannya dipilih saat paket dijual (SQL 155). Paket tidak punya stok sendiri: sisa, modal, dan harga normalnya dihitung dari isinya setiap kali dibaca.
 * Hitungan yang sama untuk pembeli ada di view shop_products_public. Ubah keduanya bila rumusnya berubah.
 */
import type { BundleChoice, BundlePart, ShopProduct } from "./shop";

export type BundleItem = { id: string; qty: number };
/** Saran paket dari Pro AI (/api/ai/paket). */
export type BundleIdea = { name: string; items: BundleItem[]; price: number; reason: string };
export const MAX_BUNDLE = 20;

export const isBundle = (p: Pick<ShopProduct, "bundle" | "parts">) => !!(p.bundle?.length || p.parts?.length);
/** Ada isi yang sudah dihapus: paket tidak bisa dijual sampai isinya diperbarui. */
export const bundleBroken = (p: Pick<ShopProduct, "bundle" | "parts">) => !!p.bundle?.length && !p.parts?.length;
/** Selisih harga paket dengan harga isinya bila dibeli satuan. */
export const bundleSaving = (p: Pick<ShopProduct, "bundle" | "parts" | "price" | "compare_price">) => (isBundle(p) ? Math.max(0, Number(p.compare_price ?? 0) - p.price) : 0);

/** Ukuran atau varian yang bisa dipilih untuk satu isi paket. undefined = isinya produk biasa. */
const choicesOf = (p: ShopProduct): BundleChoice[] | undefined => (p.has_variants ? (p.variants ?? []).filter((v) => v.variant_on !== false).map((v) => ({ id: v.id, name: v.name, variant_values: v.variant_values ?? [], track_stock: !!v.track_stock, stock: Number(v.stock ?? 0) })) : undefined);

/** Angka paket dari isinya. find harus mengembalikan produk induk beserta variants-nya. stock null = tidak ada isi yang stoknya dipantau. */
export function bundleMath(items: BundleItem[], find: (id: string) => ShopProduct | undefined) {
  const got = items.map((b) => ({ p: find(b.id), qty: Number(b.qty) }));
  const units = got.filter((x): x is { p: ShopProduct; qty: number } => !!x.p).map((x) => {
    const choices = choicesOf(x.p);
    const kids = (x.p.variants ?? []).filter((v) => v.variant_on !== false);
    return {
      ...x,
      choices,
      tracked: choices ? choices.length > 0 && choices.every((c) => c.track_stock) : !!x.p.track_stock,
      stock: choices ? choices.reduce((n, c) => n + Math.max(0, c.stock), 0) : Number(x.p.stock ?? 0),
      // Modal tiap ukuran bisa berbeda. Dipakai yang tertinggi supaya perkiraan untung tidak berlebihan; modal sebenarnya dihitung saat terjual.
      cost: choices ? Math.max(0, ...kids.map((v) => Number(v.cost ?? 0))) : Number(x.p.cost ?? 0),
      noCost: choices ? kids.some((v) => !Number(v.cost ?? 0)) : !Number(x.p.cost ?? 0),
    };
  });
  const ok = got.length > 0 && units.length === got.length && units.every((x) => !x.p.bundle?.length && (!x.choices || x.choices.length > 0));
  // Isi yang paling cepat habis menentukan sisa paket.
  const caps = units.filter((x) => x.tracked).map((x) => ({ name: x.p.name, n: Math.max(0, Math.floor(Math.round((x.stock / x.qty) * 1e6) / 1e6)) })).sort((a, b) => a.n - b.n);
  return {
    ok,
    parts: units.map((x): BundlePart => ({ id: x.p.id, name: x.p.name, qty: x.qty, ...(x.choices ? { options: x.p.options ?? [], choices: x.choices } : {}) })),
    normal: Math.round(units.reduce((n, x) => n + x.p.price * x.qty, 0)),
    cost: Math.round(units.reduce((n, x) => n + x.cost * x.qty, 0)),
    noCost: units.filter((x) => x.noCost).map((x) => x.p.name),
    stock: caps.length ? caps[0].n : null,
    limit: caps[0]?.name ?? null,
  };
}

/** Isi angka paket pada baris database milik toko. Baris dari halaman umum (tanpa kolom bundle) sudah lengkap. */
export function fillBundles(rows: ShopProduct[]): ShopProduct[] {
  if (!rows.some((r) => r.bundle?.length)) return rows;
  const by = new Map(rows.map((r) => [r.id, r.has_variants ? { ...r, variants: rows.filter((k) => k.parent_id === r.id).sort((a, b) => a.sort - b.sort) } : r]));
  return rows.map((r) => {
    if (!r.bundle?.length) return r;
    const m = bundleMath(r.bundle, (id) => by.get(id));
    if (!m.ok) return { ...r, available: false, parts: [], cost: 0, compare_price: null, track_stock: true, stock: 0 };
    return { ...r, parts: m.parts, cost: m.cost, compare_price: m.normal > r.price ? m.normal : null, track_stock: m.stock !== null, stock: m.stock ?? 0 };
  });
}

// ---- Ukuran yang dipilih saat paket dijual (SQL 155). pick = [{ id varian, qty }] untuk semua isi yang punya pilihan. ----
type WithParts = Pick<ShopProduct, "parts">;
export const needsPick = (p: WithParts) => !!p.parts?.some((x) => x.choices);
/** Pilihan milik satu isi paket. */
export const pickFor = (part: BundlePart, pick: BundleItem[]) => pick.filter((k) => part.choices?.some((c) => c.id === k.id));
export const pickQty = (l: BundleItem[]) => l.reduce((n, k) => n + k.qty, 0);
export const pickOk = (p: WithParts, pick: BundleItem[] = []) => (p.parts ?? []).every((x) => !x.choices || pickQty(pickFor(x, pick)) === Number(x.qty));
/** "ukuran" atau "warna": nama pilihan pertama yang belum lengkap, untuk tulisan tombol. */
export const pickWord = (p: WithParts, pick: BundleItem[] = []) => ((p.parts ?? []).find((x) => x.choices && pickQty(pickFor(x, pick)) !== Number(x.qty))?.options?.[0]?.name ?? "varian").toLowerCase();
/** Isi paket dengan ukuran yang sudah dipilih. */
export const pickedParts = (p: WithParts, pick: BundleItem[] = []): BundlePart[] => (p.parts ?? []).flatMap((x) => (x.choices ? pickFor(x, pick).map((k) => ({ id: k.id, qty: k.qty, name: x.choices!.find((c) => c.id === k.id)!.name, of: x.id })) : [{ id: x.id, name: x.name, qty: x.qty }]));
/** Paket yang sama dengan ukuran berbeda = baris keranjang yang berbeda. */
export const pickKey = (id: string, pick?: BundleItem[]) => (pick?.length ? `${id}|${pick.map((k) => `${k.id}:${k.qty}`).sort().join(",")}` : id);
export function readKey(key: string): { id: string; pick?: BundleItem[] } {
  const [id, rest] = key.split("|");
  return rest ? { id, pick: rest.split(",").map((s) => ({ id: s.split(":")[0], qty: Number(s.split(":")[1]) || 0 })) } : { id };
}
/** Paket terbanyak yang cukup dengan stok ukuran pilihan ini. */
export const pickMax = (p: WithParts, pick: BundleItem[], top: number) => (p.parts ?? []).flatMap((x) => x.choices ?? []).reduce((n, c) => { const k = pick.find((y) => y.id === c.id); return k && c.track_stock ? Math.min(n, Math.max(0, Math.floor(c.stock / k.qty))) : n; }, top);
/** Isi dengan satu ukuran saja tidak perlu ditanya. */
export const autoPick = (p: WithParts): BundleItem[] => (p.parts ?? []).flatMap((x) => (x.choices?.length === 1 ? [{ id: x.choices[0].id, qty: Number(x.qty) }] : []));
/** Pilihan yang dikirim ke database: dari ukuran yang dipilih, atau dari isi pesanan yang sudah tersimpan. */
export function cleanPick(v: unknown): { pick?: BundleItem[] } {
  const l = (Array.isArray(v) ? v : []).map((x) => ({ id: String(x?.id ?? "").slice(0, 40), qty: Number(x?.qty) || 0 })).filter((x) => x.id && x.qty > 0).slice(0, 100);
  return l.length ? { pick: l } : {};
}

/** Baris keranjang (key) yang stoknya kurang. Paket dan barang satuan memakai stok yang sama, jadi dihitung bersama. */
export function shortStock(cart: { key: string; id: string | null; qty: number; pick?: BundleItem[] }[], find: (id: string) => ShopProduct | undefined): Map<string, { name: string; stock: number }> {
  const need = new Map<string, number>();
  const unitsOf = (l: { id: string | null; pick?: BundleItem[] }) => { const p = l.id ? find(l.id) : undefined; return !p ? [] : p.bundle?.length ? pickedParts(p, l.pick) : [{ id: p.id, qty: 1 }]; };
  for (const l of cart) for (const u of unitsOf(l)) need.set(u.id, (need.get(u.id) ?? 0) + u.qty * l.qty);
  const out = new Map<string, { name: string; stock: number }>();
  for (const l of cart)
    for (const u of unitsOf(l)) {
      const p = find(u.id);
      if (p?.track_stock && (need.get(u.id) ?? 0) > Number(p.stock ?? 0) && !out.has(l.key)) out.set(l.key, { name: p.name, stock: Number(p.stock ?? 0) });
    }
  return out;
}
