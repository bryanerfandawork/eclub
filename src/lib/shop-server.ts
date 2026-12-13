import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { isOnline, type Shop, type ShopCustomer, type ShopOrder, type ShopProduct, type StockMove } from "./shop";

const num = <T extends Record<string, unknown>>(r: T, keys: string[]) => {
  const o: Record<string, unknown> = { ...r };
  for (const k of keys) if (o[k] !== null && o[k] !== undefined) o[k] = Number(o[k]);
  return o as T;
};
const toShop = (r: Record<string, unknown>) => num(r, ["disc_free", "disc_plus", "disc_pro", "views"]) as unknown as Shop;
const toProduct = (r: Record<string, unknown>) => num(r, ["price", "compare_price", "sort", "cost", "stock", "min_stock"]) as unknown as ShopProduct;
const toOrder = (r: Record<string, unknown>) => num(r, ["subtotal", "discount_pct", "discount", "total", "cost_total", "extra_discount", "paid"]) as unknown as ShopOrder;

/** ready=false: SQL 056 belum dijalankan. */
export const getMyShop = cache(async (): Promise<{ ready: boolean; shop: Shop | null; products: ShopProduct[] }> => {
  if (isDemoMode) return { ready: false, shop: null, products: [] };
  const { user } = await getMe();
  if (!user) return { ready: true, shop: null, products: [] };
  const supabase = await createClient();
  const { data, error } = await supabase.from("shops").select("*").eq("owner_id", user.id).maybeSingle();
  if (error) return { ready: false, shop: null, products: [] };
  if (!data) return { ready: true, shop: null, products: [] };
  const { data: prods } = await supabase.from("shop_products").select("*").eq("shop_id", data.id).order("sort").order("created_at");
  return { ready: true, shop: toShop(data), products: (prods ?? []).map(toProduct) };
});

export async function getShopBySlug(slug: string): Promise<{ shop: Shop; products: ShopProduct[] } | null> {
  if (isDemoMode || !/^[a-z0-9-]{3,30}$/.test(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("shops").select("*").eq("slug", slug).maybeSingle();
  if (!data) return null;
  const { data: prods } = await supabase.from("shop_products").select("*").eq("shop_id", data.id).order("featured", { ascending: false }).order("sort").order("created_at");
  return { shop: toShop(data), products: (prods ?? []).map(toProduct).filter((p) => p.online !== false) };
}

/** Etalase yang tampil untuk umum (terbit + pemilik masih Plus). */
export async function listShops(opts: { q?: string; category?: string; limit?: number } = {}): Promise<Shop[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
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
  const supabase = await createClient();
  let q = supabase.from("shop_products").select("*").in("shop_id", shopIds).eq("available", true).order("featured", { ascending: false }).order("created_at", { ascending: false }).limit(opts.limit ?? 48);
  if (opts.q) q = q.ilike("name", `%${opts.q.replace(/[%,()]/g, " ")}%`);
  const { data, error } = await q;
  if (error) return [];
  return (data ?? []).map(toProduct).filter(isOnline);
}

export async function getMyOrders(limit = 100): Promise<ShopOrder[]> {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_orders").select("*").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(limit);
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
  const { user } = await getMe();
  if (!user) return 0;
  const supabase = await createClient();
  const { count, error } = await supabase.from("shop_orders").select("id", { count: "exact", head: true }).eq("owner_id", user.id).eq("status", "new");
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

/** Sudah punya etalase? (ringan, untuk ajakan di Hari ini). */
export const hasShop = cache(async (): Promise<boolean> => {
  if (isDemoMode) return false;
  const { user } = await getMe();
  if (!user) return false;
  // Cukup hitung (tanpa memuat produk) karena dipanggil di menu setiap halaman.
  const supabase = await createClient();
  const { count, error } = await supabase.from("shops").select("id", { count: "exact", head: true }).eq("owner_id", user.id);
  return !error && (count ?? 0) > 0;
});

/** Pelanggan usaha (SQL 057). null = SQL belum dijalankan. */
export async function getCustomers(limit = 500): Promise<ShopCustomer[] | null> {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_customers").select("*").eq("owner_id", user.id).order("last_at", { ascending: false, nullsFirst: false }).limit(limit);
  if (error) return null;
  return (data ?? []).map((r) => num(r, ["visits", "total_spent"]) as unknown as ShopCustomer);
}

export async function getStockMoves(limit = 100, productId?: string): Promise<StockMove[]> {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  let q = supabase.from("shop_stock_moves").select("*").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(limit);
  if (productId) q = q.eq("product_id", productId);
  const { data, error } = await q;
  if (error) return [];
  return (data ?? []).map((r) => num(r, ["qty", "unit_cost", "total"]) as unknown as StockMove);
}

/** Pesanan selesai dalam rentang tanggal (WIB, YYYY-MM-DD). */
export async function getDoneOrders(from: string, to: string): Promise<ShopOrder[]> {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_orders")
    .select("*")
    .eq("owner_id", user.id)
    .eq("status", "done")
    .gte("done_at", `${from}T00:00:00+07:00`)
    .lte("done_at", `${to}T23:59:59+07:00`)
    .order("done_at", { ascending: false })
    .limit(5000);
  if (error) return [];
  return (data ?? []).map(toOrder);
}

/** Sudah menjalankan SQL 057? */
export const bizV2Ready = cache(async (): Promise<boolean> => {
  if (isDemoMode) return false;
  const supabase = await createClient();
  const { error } = await supabase.from("shop_customers").select("id", { head: true, count: "exact" }).limit(1);
  return !error;
});
