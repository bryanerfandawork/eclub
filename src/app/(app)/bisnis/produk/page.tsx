import { Go } from "@/components/go";
import { PageHeader } from "@/components/ui";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { aiConfigured } from "@/lib/ai";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { NoAccess } from "@/components/shop/no-access";
import { ProductManager } from "./product-manager";
import { ProductApprovals, TeamProducts } from "@/components/shop/product-requests";
import { getProductRequests } from "@/lib/product-requests";
import { getMe } from "@/lib/me";
import { Info } from "@/components/info";
import { canShop, getMyShop } from "@/lib/shop-server";
import { sectionNames } from "@/lib/variants";

export const metadata = { title: "Produk Etalase" };

export default async function ProdukPage() {
  const [{ ready, shop, catalog, access }, account, aiLimit] = await Promise.all([getMyShop(), getAccount(), getLimit("ai_messages")]);
  if (!ready) return <div className="card p-6 text-sm text-muted">Bisnisku aktif setelah SQL 056 dijalankan.</div>;
  if (!shop) return <Go to="/bisnis" />;
  if (!access.owner) {
    if (!canShop(access, "produk")) return <NoAccess what="Produk" />;
    const [requests, me] = await Promise.all([getProductRequests(shop.id), getMe()]);
    if (!requests) return <div className="card p-6 text-sm text-muted">Ajuan produk aktif setelah SQL 181 dijalankan.</div>;
    const names = sectionNames(catalog);
    return (
      <>
        <PageHeader eyebrow={shop.name} title="Produk" />
        <p className="-mt-2 mb-4 text-sm text-muted">Produk baru dan hapusan berlaku setelah pemilik ACC.<Info title="Ajukan produk">Ajukan produk baru atau minta menghapus produk dari sini. Pemilik mendapat pemberitahuan, lalu menyetujui atau menolak. Anda dikabari hasilnya.</Info></p>
        <TeamProducts products={catalog.map((p) => ({ id: p.id, name: p.name, price: p.price, photo: p.photos[0] }))} sections={names.map((name) => ({ name, count: catalog.filter((p) => p.section === name).length }))} requests={requests.filter((r) => r.by_user === me.user?.id)} />
      </>
    );
  }
  const requests = (await getProductRequests(shop.id)) ?? [];
  const notes: Record<string, string> = {};
  for (const r of requests) {
    const p = r.kind === "delete" ? catalog.find((x) => x.id === r.product_id) : null;
    if (!p) continue;
    const ids = [p.id, ...(p.variants ?? []).map((v) => v.id)];
    const packs = catalog.filter((x) => x.bundle?.some((b) => ids.includes(b.id))).map((x) => x.name);
    notes[p.id] = [p.variants?.length ? `${p.variants.length} varian ikut terhapus.` : "", packs.length ? `Dipakai paket ${packs.join(", ")}; paket itu berhenti dijual.` : ""].filter(Boolean).join(" ");
  }
  let hpp: { id: string; name: string; hpp: number; price: number }[] = [];
  if (!isDemoMode) {
    const supabase = await createClient();
    const { data } = await supabase.from("fin_products").select("id, name, hpp, price").order("created_at", { ascending: false });
    hpp = (data ?? []).map((r) => ({ id: r.id as string, name: r.name as string, hpp: Number(r.hpp), price: Number(r.price) }));
  }
  return (
    <>
      <PageHeader eyebrow="Bisnisku" title="Produk" desc="Satu daftar produk untuk Kasir dan Etalase online. Isi modal per item (atau ambil dari Kalkulator HPP) supaya laba per produk langsung terlihat." />
      <ProductApprovals requests={requests} notes={notes} />
      <ProductManager products={catalog} hpp={hpp} category={shop.category} ai={!aiConfigured() ? "off" : aiLimit === 0 ? "locked" : "on"} plus={account.plan === "plus" || isAdmin(account.role)} />
    </>
  );
}
