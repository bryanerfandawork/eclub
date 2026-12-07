import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMyShop } from "@/lib/shop-server";
import { ProductManager } from "./product-manager";

export const metadata = { title: "Produk Etalase" };

export default async function ProdukPage() {
  const { ready, shop, products } = await getMyShop();
  if (!ready) return <div className="card p-6 text-sm text-muted">Etalase Bisnis aktif setelah SQL 056 dijalankan.</div>;
  if (!shop) redirect("/bisnis");
  let hpp: { id: string; name: string; hpp: number; price: number }[] = [];
  if (!isDemoMode) {
    const supabase = await createClient();
    const { data } = await supabase.from("fin_products").select("id, name, hpp, price").order("created_at", { ascending: false });
    hpp = (data ?? []).map((r) => ({ id: r.id as string, name: r.name as string, hpp: Number(r.hpp), price: Number(r.price) }));
  }
  return (
    <>
      <PageHeader eyebrow="Bisnis Saya" title="Produk" desc="Produk yang tampil di etalase. Sambungkan ke Kalkulator HPP supaya untung per item langsung terlihat." />
      <ProductManager products={products} hpp={hpp} />
    </>
  );
}
