import "server-only";
import { pageAll } from "./page-all";
import { cache } from "react";
import { cookies } from "next/headers";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import { getMe } from "./me";
import { isOnline, type Shop, type ShopCustomer, type ShopOrder, type ShopProduct, type StockMove } from "./shop";
import { groupProducts } from "./variants";
import type { Rating, ShopPost, ShopReview, ShopStat } from "./shop-profile";
import { todayJakarta } from "./format";

const num = <T extends Record<string, unknown>>(r: T, keys: string[]) => {
  const o: Record<string, unknown> = { ...r };
  for (const k of keys) if (o[k] !== null && o[k] !== undefined) o[k] = Number(o[k]);
  return o as T;
};
const toShop = (r: Record<string, unknown>) => num(r, ["disc_free", "disc_plus", "disc_pro", "views", "tax_rate"]) as unknown as Shop;
const toProduct = (r: Record<string, unknown>) => num(r, ["price", "compare_price", "sort", "cost", "stock", "min_stock", "reorder_qty", "price_max"]) as unknown as ShopProduct;
const toOrder = (r: Record<string, unknown>) => num(r, ["subtotal", "discount_pct", "discount", "total", "cost_total", "extra_discount", "paid"]) as unknown as ShopOrder;

export const SHOP_COOKIE = "eclub_shop";
export type ShopPerm = "kasir" | "stok" | "laporan" | "gaji" | "acc" | "produk";
/** Satu bisnis yang bisa dibuka: milik sendiri (mine) atau sebagai operator (roles). */
export type ShopRef = { id: string; name: string; slug: string; logo_url: string | null; owner_id: string; mine: boolean; roles: ShopPerm[] };
export type ShopAccess = { owner: boolean; perms: ShopPerm[] };

/** Semua bisnis milik sendiri + yang dioperasikan (SQL 098). */
export const getMyShops = cache(async (): Promise<{ ready: boolean; list: ShopRef[] }> => {
  if (isDemoMode) return { ready: false, list: [] };
  const { user } = await getMe();
  if (!user) return { ready: true, list: [] };
  const supabase = await createClient();
  const cols = "id, name, slug, logo_url, owner_id, created_at";
  const [own, ops] = await Promise.all([
    supabase.from("shops").select(cols).eq("owner_id", user.id).order("created_at"),
    supabase.from("shop_operators").select("shop_id, roles").eq("user_id", user.id),
  ]);
  if (own.error) return { ready: false, list: [] };
  const list: ShopRef[] = (own.data ?? []).map((r) => ({ id: r.id, name: r.name, slug: r.slug, logo_url: r.logo_url, owner_id: r.owner_id, mine: true, roles: [] }));
  const opRows = ops.error ? [] : (ops.data ?? []);
  if (opRows.length) {
    const { data } = await supabase.from("shops").select(cols).in("id", opRows.map((o) => o.shop_id));
    for (const r of data ?? []) {
      const roles = (opRows.find((o) => o.shop_id === r.id)?.roles ?? []) as ShopPerm[];
      if (!list.some((x) => x.id === r.id)) list.push({ id: r.id, name: r.name, slug: r.slug, logo_url: r.logo_url, owner_id: r.owner_id, mine: false, roles });
    }
  }
  return { ready: true, list };
});

/** Bisnis yang sedang dibuka (dipilih lewat cookie), lengkap dengan produk dan hak akses. products = semua yang bisa dijual dan punya stok (varian dihitung satu per satu); catalog = kartu produk, variannya di dalam (SQL 138). ready=false: SQL 056 belum dijalankan. */
export const getMyShop = cache(async (): Promise<{ ready: boolean; shop: Shop | null; products: ShopProduct[]; catalog: ShopProduct[]; access: ShopAccess; shops: ShopRef[] }> => {
  const none: ShopAccess = { owner: false, perms: [] };
  const { ready, list } = await getMyShops();
  if (!ready || !list.length) return { ready, shop: null, products: [], catalog: [], access: none, shops: list };
  const want = (await cookies()).get(SHOP_COOKIE)?.value;
  const ref = list.find((x) => x.id === want) ?? list.find((x) => x.mine) ?? list[0];
  const supabase = await createClient();
  const [{ data, error }, { data: prods }] = await Promise.all([
    supabase.from("shops").select("*").eq("id", ref.id).maybeSingle(),
    supabase.from("shop_products").select("*").eq("shop_id", ref.id).order("sort").order("created_at"),
  ]);
  if (error || !data) return { ready: !error, shop: null, products: [], catalog: [], access: none, shops: list };
  const { catalog, items } = groupProducts((prods ?? []).map(toProduct));
  return { ready: true, shop: toShop(data), products: items, catalog, access: { owner: ref.mine, perms: ref.roles }, shops: list };
});

/** Kartu produk dari beberapa bisnis sekaligus, urut seperti ids. */
export async function getCatalogs(ids: string[]): Promise<ShopProduct[]> {
  if (isDemoMode || !ids.length) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("shop_products").select("*").in("shop_id", ids).order("sort").order("created_at").limit(1000);
  const rows = (data ?? []) as (Record<string, unknown> & { shop_id: string })[];
  return ids.flatMap((id) => groupProducts(rows.filter((r) => r.shop_id === id).map(toProduct)).catalog);
}

/** Boleh melakukan perm di bisnis yang sedang dibuka? Pemilik selalu (cek Plus terpisah). */
export const canShop = (a: ShopAccess, perm: ShopPerm) => a.owner || a.perms.includes(perm);

/** id bisnis yang sedang dibuka (untuk filter data). */
async function activeShopId(): Promise<string | null> {
  return (await getMyShop()).shop?.id ?? null;
}

/** Produk untuk umum tanpa modal & resep (SQL 140). Halaman publik jangan membaca shop_products langsung. */
const PUBLIC_PRODUCTS = "shop_products_public";
/** SQL 140 belum dijalankan: view belum ada, baca tabelnya seperti dulu. */
const noTable = (e: { code?: string }) => e.code === "PGRST205" || e.code === "42P01";

export async function getShopBySlug(slug: string): Promise<{ shop: Shop; products: ShopProduct[] } | null> {
  if (isDemoMode || !/^[a-z0-9-]{3,30}$/.test(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("shops").select("*").eq("slug", slug).maybeSingle();
  if (!data) return null;
  const read = (table: string) => supabase.from(table).select("*").eq("shop_id", data.id).order("featured", { ascending: false }).order("sort").order("created_at");
  let { data: prods, error } = await read(PUBLIC_PRODUCTS);
  if (error && noTable(error)) ({ data: prods, error } = await read("shop_products"));
  // Modal, resep, dan batas stok adalah rahasia toko: tidak ikut dikirim ke halaman pembeli.
  const safe = (prods ?? []).map(toProduct).filter((p) => p.online !== false).map((p) => ({ ...p, cost: undefined, recipe: undefined, min_stock: undefined, reorder_qty: undefined, fin_product_id: null }));
  return { shop: toShop(data), products: groupProducts(safe).catalog };
}

/** Etalase yang tampil untuk umum (terbit + pemilik masih Plus). */
export async function listShops(opts: { q?: string; category?: string; limit?: number } = {}): Promise<Shop[]> {
  if (isDemoMode) return [];
  const supabase = createPublicClient();
  let q = supabase.from("shops").select("*").eq("published", true).order("updated_at", { ascending: false }).limit(opts.limit ?? 60);
  if (opts.category) q = q.eq("category", opts.category);
  if (opts.q) q = q.or(`name.ilike.%${opts.q.replace(/[%,()]/g, " ")}%,tagline.ilike.%${opts.q.replace(/[%,()]/g, " ")}%`);
  const { data, error } = await q;
  if (error) return [];
  return (data ?? []).map(toShop);
}

/** Produk dari etalase-etalase yang tampil. */
export async function listProducts(shopIds: string[], opts: { q?: string; limit?: number } = {}): Promise<ShopProduct[]> {
  if (isDemoMode || !shopIds.length) return [];
  const supabase = createPublicClient();
  const run = (table: string, roots: boolean) => {
    let q = supabase.from(table).select("*").in("shop_id", shopIds).eq("available", true).order("featured", { ascending: false }).order("created_at", { ascending: false }).limit(opts.limit ?? 48);
    if (roots) q = q.is("parent_id", null);
    if (opts.q) q = q.ilike("name", `%${opts.q.replace(/[%,()]/g, " ")}%`);
    return q;
  };
  let { data, error } = await run(PUBLIC_PRODUCTS, true);
  if (error && noTable(error)) ({ data, error } = await run("shop_products", true));
  // SQL 138 belum dijalankan: belum ada varian.
  if (error && /parent_id/i.test(error.message)) ({ data, error } = await run("shop_products", false));
  if (error) return [];
  return (data ?? []).map(toProduct).filter(isOnline);
}

export async function getMyOrders(limit = 100): Promise<ShopOrder[]> {
  if (isDemoMode) return [];
  const sid = await activeShopId();
  if (!sid) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_orders").select("*").eq("shop_id", sid).order("created_at", { ascending: false }).limit(limit);
  if (error) return [];
  return (data ?? []).map(toOrder);
}

export async function getOrder(id: string): Promise<ShopOrder | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("shop_orders").select("*").eq("id", id).maybeSingle();
  return data ? toOrder(data) : null;
}

/** Jumlah pesanan baru (untuk Hari ini). 0 bila SQL belum dijalankan. */
export const countNewOrders = cache(async (): Promise<number> => {
  if (isDemoMode) return 0;
  const sid = await activeShopId();
  if (!sid) return 0;
  const supabase = await createClient();
  const { count, error } = await supabase.from("shop_orders").select("id", { count: "exact", head: true }).eq("shop_id", sid).eq("status", "new");
  return error ? 0 : (count ?? 0);
});

/** Omzet pesanan selesai bulan ini (WIB). */
export function monthSales(orders: ShopOrder[], month: string) {
  const done = orders.filter((o) => o.status === "done" && (o.done_at ?? o.created_at).slice(0, 7) === month);
  return { count: done.length, total: done.reduce((n, o) => n + o.total, 0) };
}

/** Pemilik usaha = sudah ada catatan pemasukan/pengeluaran di buku usaha miliknya sendiri (SQL 056). */
export const isBusinessOwner = cache(async (): Promise<boolean> => {
  if (isDemoMode) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_business_owner");
  return !error && data === true;
});

/** Punya bisnis sendiri atau jadi operator? (ringan, tanpa memuat produk; dipanggil di menu setiap halaman). */
export const hasShop = cache(async (): Promise<boolean> => (await getMyShops()).list.length > 0);

/** Jadi operator bisnis orang lain (tampilkan ikon Bisnisku walau akun gratis). */
export const isShopOperator = cache(async (): Promise<boolean> => (await getMyShops()).list.some((x) => !x.mine));

/** Ringkasan semua bisnis milik sendiri: omzet bulan ini + pesanan baru per bisnis (pantau dari satu tempat). */
export async function getShopsSummary(ids: string[], month: string): Promise<Record<string, { sales: number; count: number; fresh: number }>> {
  const out: Record<string, { sales: number; count: number; fresh: number }> = {};
  for (const id of ids) out[id] = { sales: 0, count: 0, fresh: 0 };
  if (isDemoMode || !ids.length) return out;
  const supabase = await createClient();
  const { rows } = await pageAll<{ shop_id: string; status: string; total: number; done_at: string | null }>((a, b) =>
    supabase
      .from("shop_orders")
      .select("shop_id, status, total, done_at")
      .in("shop_id", ids)
      .or(`status.eq.new,done_at.gte.${month}-01T00:00:00+07:00`)
      .order("id")
      .range(a, b),
  );
  // Bulan dihitung menurut jam Indonesia: penjualan tanggal 1 dini hari masuk bulan yang baru.
  const monthOf = (iso: string) => new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 7);
  for (const o of rows) {
    const r = out[o.shop_id];
    if (!r) continue;
    if (o.status === "new") r.fresh++;
    if (o.status === "done" && o.done_at && monthOf(o.done_at) === month) { r.sales += Number(o.total) || 0; r.count++; }
  }
  return out;
}

/** Pelanggan usaha (SQL 057). null = SQL belum dijalankan. */
export async function getCustomers(limit = 500): Promise<ShopCustomer[] | null> {
  if (isDemoMode) return [];
  const sid = await activeShopId();
  if (!sid) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_customers").select("*").eq("shop_id", sid).order("last_at", { ascending: false, nullsFirst: false }).limit(limit);
  if (error) return null;
  return (data ?? []).map((r) => num(r, ["visits", "total_spent"]) as unknown as ShopCustomer);
}

export async function getStockMoves(limit = 100, productId?: string): Promise<StockMove[]> {
  if (isDemoMode) return [];
  const sid = await activeShopId();
  if (!sid) return [];
  const supabase = await createClient();
  let q = supabase.from("shop_stock_moves").select("*").eq("shop_id", sid).order("created_at", { ascending: false }).limit(limit);
  if (productId) q = q.eq("product_id", productId);
  const { data, error } = await q;
  if (error) return [];
  return (data ?? []).map((r) => num(r, ["qty", "unit_cost", "total"]) as unknown as StockMove);
}

/** Pesanan selesai dalam rentang tanggal (WIB, YYYY-MM-DD). */
export async function getDoneOrders(from: string, to: string): Promise<ShopOrder[]> {
  if (isDemoMode) return [];
  const sid = await activeShopId();
  if (!sid) return [];
  const supabase = await createClient();
  const { rows, error } = await pageAll<Record<string, unknown>>((a, b) => supabase
    .from("shop_orders")
    .select("*")
    .eq("shop_id", sid)
    .eq("status", "done")
    .gte("done_at", `${from}T00:00:00+07:00`)
    .lte("done_at", `${to}T23:59:59+07:00`)
    .order("done_at", { ascending: false })
    .order("id")
    .range(a, b));
  if (error) return [];
  return rows.map(toOrder);
}

/** Sudah menjalankan SQL 057? */
export const bizV2Ready = cache(async (): Promise<boolean> => {
  if (isDemoMode) return false;
  const supabase = await createClient();
  const { error } = await supabase.from("shop_customers").select("id", { head: true, count: "exact" }).limit(1);
  return !error;
});

// ---------------------------------------------------------------------------
// Profil toko lengkap (SQL 133). Semua mengembalikan kosong bila SQL belum dijalankan.
// ---------------------------------------------------------------------------
export async function getShopPosts(shopId: string, limit = 100): Promise<ShopPost[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_posts").select("*").eq("shop_id", shopId).order("created_at", { ascending: false }).limit(limit);
  return error ? [] : ((data ?? []) as ShopPost[]);
}

/** Kabar & promo terbaru yang masih berlaku dari beberapa toko (halaman Etalase). */
export async function listPosts(shopIds: string[], limit = 12): Promise<ShopPost[]> {
  if (isDemoMode || !shopIds.length) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_posts").select("*").in("shop_id", shopIds).or(`ends_on.is.null,ends_on.gte.${todayJakarta()}`).gte("created_at", new Date(Date.now() - 45 * 86_400_000).toISOString()).order("created_at", { ascending: false }).limit(limit * 3);
  if (error) return [];
  // Paling banyak 2 per toko supaya semua usaha kebagian tempat.
  const seen: Record<string, number> = {};
  return ((data ?? []) as ShopPost[]).filter((p) => (seen[p.shop_id] = (seen[p.shop_id] ?? 0) + 1) <= 2).slice(0, limit);
}

export async function getShopReviews(shopId: string, limit = 100): Promise<ShopReview[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_reviews").select("id, shop_id, name, rating, body, reply, replied_at, hidden, reported_at, created_at").eq("shop_id", shopId).order("created_at", { ascending: false }).limit(limit);
  return error ? [] : ((data ?? []) as ShopReview[]);
}

export async function getRatings(shopIds: string[]): Promise<Record<string, Rating>> {
  if (isDemoMode || !shopIds.length) return {};
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_ratings", { p_shops: shopIds.slice(0, 300) });
  if (error) return {};
  return Object.fromEntries(((data ?? []) as { shop_id: string; avg: number; n: number }[]).map((r) => [r.shop_id, { avg: Number(r.avg), n: Number(r.n) }]));
}

/** Angka harian sejak tanggal tertentu (WIB). */
export async function getShopStats(shopId: string, from: string): Promise<ShopStat[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_stats").select("day, views, wa, maps, phone, link, share").eq("shop_id", shopId).gte("day", from).order("day");
  return error ? [] : ((data ?? []) as ShopStat[]);
}
