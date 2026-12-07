import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { BizPitch } from "@/components/shop/biz-pitch";
import { getAccount, isAdmin } from "@/lib/plans";
import { getMe } from "@/lib/me";
import { getMyShop } from "@/lib/shop-server";
import { shopOptions } from "@/lib/shop-options";
import { ShopForm } from "./shop-form";

export const metadata = { title: "Pengaturan Toko" };

export default async function TokoPage() {
  const [{ ready, shop }, account, me] = await Promise.all([getMyShop(), getAccount(), getMe()]);
  if (!ready) return <div className="card p-6 text-sm text-muted">Etalase Bisnis aktif setelah SQL 056 dijalankan.</div>;
  const seller = account.plan === "plus" || isAdmin(account.role);
  if (!shop && !seller) return <BizPitch />;
  if (!shop && seller) redirect("/bisnis");
  const opts = await shopOptions();
  return (
    <>
      <PageHeader eyebrow="Bisnis Saya" title="Pengaturan toko" desc="Semua yang tampil di etalase Anda diatur di sini." />
      <ShopForm shop={shop} {...opts} defaults={{ name: me.row?.full_name ?? "", whatsapp: me.row?.whatsapp ?? "", province: me.row?.regency?.split(".")[0] ?? "", regency: me.row?.regency ?? "" }} />
    </>
  );
}
