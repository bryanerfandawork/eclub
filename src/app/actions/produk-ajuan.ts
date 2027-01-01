"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMyShop } from "@/lib/shop-server";
import { cleanSection, sameSection, sectionNames } from "@/lib/variants";

const DEMO = "Mode demo: belum bisa disimpan.";
const NOT_READY = "Ajuan produk aktif setelah SQL 181 dijalankan.";
const clean = (m: string) => (/shop_product_(ask|decide|request)/i.test(m) && /schema cache|does not exist|could not find/i.test(m) ? NOT_READY : m.replace(/^.*?error:\s*/i, ""));

function refresh(slug?: string) {
  for (const p of ["/bisnis", "/bisnis/produk", "/bisnis/kasir", "/bisnis/stok", "/etalase"]) revalidatePath(p);
  if (slug) revalidatePath(`/toko/${slug}`);
}

export type NewProduct = { name: string; price: number; unit: string; section: string; description: string; photos: string[]; stock: string };

/** Anggota tim mengajukan. Produk belum berubah sebelum pemilik ACC; hak dan isinya dicek lagi di database. */
export async function askProduct(input: { kind: "add"; product: NewProduct } | { kind: "delete"; id: string; reason: string }): Promise<{ error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const { shop, catalog } = await getMyShop();
  if (!shop) return { error: "Bisnis tidak ditemukan." };
  let p: Record<string, unknown>;
  if (input.kind === "add") {
    const x = input.product;
    const typed = cleanSection(x.section);
    const stock = String(x.stock ?? "").trim().replace(",", ".");
    if (stock && !(Number(stock) >= 0)) return { error: "Stok awal harus berupa angka." };
    p = { name: x.name, price: Math.max(0, Math.round(Number(x.price) || 0)), unit: x.unit, section: typed ? (sameSection(typed, sectionNames(catalog)) ?? typed) : "", description: x.description, photos: x.photos.slice(0, 5), stock };
  } else p = { reason: input.reason };
  const supabase = await createClient();
  const { error } = await supabase.rpc("shop_product_ask", { p_shop: shop.id, p_kind: input.kind, p_product: input.kind === "delete" ? input.id : null, p });
  if (error) return { error: clean(error.message) };
  refresh();
  return {};
}

export async function decideProduct(id: string, ok: boolean, reply: string): Promise<{ error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const { shop } = await getMyShop();
  const supabase = await createClient();
  const { error } = await supabase.rpc("shop_product_decide", { p_req: id, p_ok: ok, p_reply: reply });
  if (error) return { error: clean(error.message) };
  refresh(shop?.slug);
  return {};
}

export async function cancelProductRequest(id: string): Promise<{ error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const supabase = await createClient();
  const { error } = await supabase.rpc("shop_product_request_cancel", { p_req: id });
  if (error) return { error: clean(error.message) };
  refresh();
  return {};
}
