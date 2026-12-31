import "server-only";
import { pageAll } from "./page-all";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getBooks, getPockets } from "./finance-server";
import type { Material, Production, ShopLink } from "./biz-connect";

const n = (v: unknown) => (v == null ? v : Number(v));

/** Aktivitas & buku keuangan yang terhubung ke bisnis (SQL 107). null = SQL belum dijalankan. */
export const getShopLinks = cache(async (shopId: string): Promise<ShopLink[] | null> => {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_link_names", { p_shop: shopId });
  if (error) return null;
  return (data ?? []) as ShopLink[];
});

export async function getMaterials(shopId: string): Promise<Material[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_materials").select("*").eq("shop_id", shopId).order("name").limit(500);
  if (error) return [];
  return (data ?? []).map((r) => ({ ...r, price: Number(r.price), stock: Number(r.stock), min_stock: Number(r.min_stock) }) as Material);
}

const toProd = (r: Record<string, unknown>) => ({ ...r, qty_plan: n(r.qty_plan), qty_made: n(r.qty_made), unit_cost: Number(r.unit_cost) }) as unknown as Production;

export async function getProductions(shopId: string, limit = 60): Promise<Production[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_productions").select("*").eq("shop_id", shopId).order("created_at", { ascending: false }).limit(limit);
  if (error) return [];
  return (data ?? []).map(toProd);
}

/** Produksi yang terbuka untuk satu Aktivitas (kartu di halaman Aktivitas). Diam bila SQL belum ada. */
async function getWsProductionsRaw(wsId: string): Promise<{ list: Production[]; shops: { shop_id: string; shop_name: string; role: string }[] }> {
  if (isDemoMode) return { list: [], shops: [] };
  const supabase = await createClient();
  const [{ data: shops, error }, { data }] = await Promise.all([
    supabase.rpc("ws_shop_links", { p_ws: wsId }),
    supabase.from("shop_productions").select("*").eq("workspace_id", wsId).in("status", ["suggest", "plan"]).order("created_at").limit(60),
  ]);
  if (error) return { list: [], shops: [] };
  return { list: (data ?? []).map(toProd), shops: (shops ?? []) as { shop_id: string; shop_name: string; role: string }[] };
}
export const getWsProductions = cache(getWsProductionsRaw);

export type ProductionKit = {
  shop_id: string;
  shop_name: string;
  products: { id: string; name: string; unit: string | null; photo: string | null; stock: number; track: boolean; min: number; reorder: number; yield: number; lines: { m: string | null; name: string; qty: number; unit: string }[] }[];
  materials: { id: string; name: string; unit: string; stock: number; track: boolean; min: number }[];
};

/** Produk & bahan untuk tim produksi di Aktivitas, tanpa harga (SQL 161). null = SQL belum dijalankan. */
export async function getProductionKit(wsId: string): Promise<ProductionKit[] | null> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_production_kit", { p_ws: wsId });
  if (error) return null;
  return (data ?? []) as ProductionKit[];
}

/** Barang produksi yang terhubung ke satu tugas (kartu konfirmasi di halaman tugas). */
export async function getTaskProductions(taskId: string): Promise<Production[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_productions").select("*").eq("task_id", taskId).neq("status", "cancel").order("created_at").limit(30);
  if (error) return [];
  return (data ?? []).map(toProd);
}

/** Omzet bisnis sejak 1 Januari (untuk batas pajak setahun). */
export async function ytdRevenue(shopId: string, year: string): Promise<number> {
  if (isDemoMode) return 0;
  const supabase = await createClient();
  const { rows, error } = await pageAll<{ total: number }>((a, b) => supabase.from("shop_orders").select("total").eq("shop_id", shopId).eq("status", "done").gte("done_at", `${year}-01-01T00:00:00+07:00`).order("id").range(a, b));
  if (error) return 0;
  return rows.reduce((s, r) => s + (Number(r.total) || 0), 0);
}

/** Buku usaha milik sendiri yang terhubung ke bisnis (+ buku kantong utama) ikut status "hanya dikelola" → tidak masuk kekayaan bersih. */
export async function syncManagedBooks(shopId: string, pocketId: string | null | undefined, managed: boolean, books?: string[]) {
  const supabase = await createClient();
  const linked = books ?? (((await supabase.from("shop_links").select("ref_id").eq("shop_id", shopId).eq("kind", "book")).data ?? []) as { ref_id: string }[]).map((r) => r.ref_id);
  const [all, pockets] = await Promise.all([getBooks(), pocketId ? getPockets() : Promise.resolve([])]);
  const mine = all.filter((b) => b.mine && b.kind === "business");
  const main = pocketId ? pockets.find((p) => p.id === pocketId)?.book_id : null;
  const ids = [...new Set([...linked, ...(main ? [main] : [])])].filter((id) => mine.some((b) => b.id === id));
  if (ids.length) await supabase.from("fin_books").update({ managed_only: managed }).in("id", ids);
}
