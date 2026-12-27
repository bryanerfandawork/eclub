import { Go } from "@/components/go";
import { PageHeader } from "@/components/ui";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMyShop } from "@/lib/shop-server";
import { aiConfigured } from "@/lib/ai";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { NoAccess } from "@/components/shop/no-access";
import { ProductManager } from "./product-manager";

export const metadata = { title: "Produk Etalase" };

export default async function ProdukPage() {
  const [{ ready, shop, catalog, access }, account, aiLimit] = await Promise.all([getMyShop(), getAccount(), getLimit("ai_messages")]);
  if (!ready) return <div className="card p-6 text-sm text-muted">Bisnisku aktif setelah SQL 056 dijalankan.</div>;
  if (!shop) return <Go to="/bisnis" />;
  if (!access.owner) return <NoAccess what="Produk" />;
  let hpp: { id: string; name: string; hpp: number; price: number }[] = [];
  if (!isDemoMode) {
    const supabase = await createClient();
    const { data } = await supabase.from("fin_products").select("id, name, hpp, price").order("created_at", { ascending: false });
    hpp = (data ?? []).map((r) => ({ id: r.id as string, name: r.name as string, hpp: Number(r.hpp), price: Number(r.price) }));
  }
  return (
    <>
      <PageHeader eyebrow="Bisnisku" title="Produk" desc="Satu daftar produk untuk Kasir dan Etalase online. Isi modal per item (atau ambil dari Kalkulator HPP) supaya laba per produk langsung terlihat." />
      <ProductManager products={catalog} hpp={hpp} category={shop.category} ai={!aiConfigured() ? "off" : aiLimit === 0 ? "locked" : "on"} plus={account.plan === "plus" || isAdmin(account.role)} />
    </>
  );
}
