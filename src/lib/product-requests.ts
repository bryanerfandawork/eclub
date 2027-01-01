import "server-only";
import { createClient } from "./supabase/server";

/** Ajuan tambah / hapus produk dari tim (SQL 181). */
export type ProductRequest = {
  id: string;
  kind: "add" | "delete";
  product_id: string | null;
  name: string;
  price: number;
  data: { description?: string | null; unit?: string | null; section?: string | null; photos?: string[]; stock?: number | null; reason?: string | null };
  status: "pending" | "approved" | "rejected" | "cancelled";
  by_user: string | null;
  by_name: string | null;
  reply: string | null;
  created_at: string;
};

/** null = SQL 181 belum dijalankan. RLS: pemilik melihat semua, anggota hanya ajuannya sendiri. Yang menunggu selalu di atas. */
export async function getProductRequests(shopId: string): Promise<ProductRequest[] | null> {
  const supabase = await createClient();
  const read = () => supabase.from("shop_product_requests").select("*").eq("shop_id", shopId).order("created_at", { ascending: false });
  const [wait, done] = await Promise.all([read().eq("status", "pending"), read().neq("status", "pending").limit(10)]);
  if (wait.error || done.error) return null;
  return [...(wait.data ?? []), ...(done.data ?? [])].map((r) => ({ ...r, price: Number(r.price) }) as ProductRequest);
}

export async function countProductRequests(shopId: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("shop_product_requests").select("id", { count: "exact", head: true }).eq("shop_id", shopId).eq("status", "pending");
  return count ?? 0;
}
