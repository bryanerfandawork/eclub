import { Go } from "@/components/go";
import { PageHeader } from "@/components/ui";
import { PlusLock } from "@/components/plus-lock";
import { NoAccess } from "@/components/shop/no-access";
import { aiConfigured } from "@/lib/ai";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { getMyShop } from "@/lib/shop-server";
import { sectionNames } from "@/lib/variants";
import { BulkUpload } from "./bulk-upload";

export const metadata = { title: "Unggah Banyak Produk" };
export const maxDuration = 60;

export default async function MassalPage() {
  const [{ ready, shop, catalog, access }, account, aiLimit] = await Promise.all([getMyShop(), getAccount(), getLimit("ai_messages")]);
  if (!ready) return <div className="card p-6 text-sm text-muted">Bisnisku aktif setelah SQL 056 dijalankan.</div>;
  if (!shop) return <Go to="/bisnis" />;
  if (!access.owner) return <NoAccess what="Produk" />;
  const plus = account.plan === "plus" || isAdmin(account.role);
  return (
    <>
      <PageHeader eyebrow="Bisnisku › Produk" title="Unggah banyak produk" desc="Pilih semua fotonya, isi yang sama cukup sekali, lalu lengkapi namanya. Satu foto jadi satu produk." />
      {plus ? (
        <BulkUpload shopId={shop.id} category={shop.category} sections={sectionNames(catalog).map((name) => ({ name, count: catalog.filter((p) => p.section === name).length }))} ai={!aiConfigured() ? "off" : aiLimit === 0 ? "locked" : "on"} />
      ) : (
        <PlusLock title="Unggah banyak produk sekaligus" desc="Tidak perlu mengisi satu per satu lagi." points={["Pilih sampai 30 foto sekali jalan", "Harga, kategori, dan ukuran diterapkan ke semua", "Tempel daftar nama dan harga dari WhatsApp atau Excel"]} />
      )}
    </>
  );
}
