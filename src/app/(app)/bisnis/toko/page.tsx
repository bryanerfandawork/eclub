import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { BizPitch } from "@/components/shop/biz-pitch";
import { getAccount, isAdmin } from "@/lib/plans";
import { getMe } from "@/lib/me";
import { getMyShop } from "@/lib/shop-server";
import { NoAccess } from "@/components/shop/no-access";
import { shopOptions } from "@/lib/shop-options";
import { ShopForm } from "./shop-form";

export const metadata = { title: "Pengaturan Toko" };

export default async function TokoPage({ searchParams }: { searchParams: Promise<{ baru?: string }> }) {
  const [{ ready, shop: active, access, shops }, account, me, sp] = await Promise.all([getMyShop(), getAccount(), getMe(), searchParams]);
  // ?baru=1 = tambah bisnis berikutnya (SQL 098). Operator tidak boleh mengubah toko pemilik.
  const isNew = sp.baru === "1" && shops.some((x) => x.mine);
  if (active && !access.owner && !isNew) return <NoAccess what="Pengaturan toko" />;
  const shop = isNew ? null : active;
  if (!ready) return <div className="card p-6 text-sm text-muted">Etalase Bisnis aktif setelah SQL 056 dijalankan.</div>;
  const seller = account.plan === "plus" || isAdmin(account.role);
  if (!shop && !seller) return <BizPitch />;
  if (!shop && seller && !isNew) redirect("/bisnis");
  const opts = await shopOptions();
  return (
    <>
      <PageHeader eyebrow="Bisnisku" title={isNew ? "Tambah bisnis baru" : "Pengaturan toko"} desc={isNew ? "Isi nama & WhatsApp, simpan, lalu tambahkan produk. Bisnis lama tetap aman." : "Semua yang tampil di etalase Anda diatur di sini."} />
      <ShopForm shop={shop} isNew={isNew} {...opts} defaults={{ name: me.row?.full_name ?? "", whatsapp: me.row?.whatsapp ?? "", province: me.row?.regency?.split(".")[0] ?? "", regency: me.row?.regency ?? "" }} />
    </>
  );
}
