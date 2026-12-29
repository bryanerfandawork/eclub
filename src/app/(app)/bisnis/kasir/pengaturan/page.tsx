import Link from "next/link";
import { Go } from "@/components/go";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { NoAccess } from "@/components/shop/no-access";
import { getAccount, isAdmin } from "@/lib/plans";
import { Unrecorded } from "@/components/shop/unrecorded";
import { getPayMethods, getUnrecorded } from "@/lib/shift-server";
import { shopOptions } from "@/lib/shop-options";
import { getMyShop } from "@/lib/shop-server";
import { NotaForm } from "./nota";
import { MethodList, ShiftRule } from "./settings";

export const metadata = { title: "Pengaturan Kasir" };

export default async function PengaturanKasirPage() {
  const [{ ready, shop, access }, account] = await Promise.all([getMyShop(), getAccount()]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) return <Go to="/bisnis" />;
  if (!access.owner) return <NoAccess what="Pengaturan Kasir" />;
  if (!(account.plan === "plus" || isAdmin(account.role))) return <BizPitch />;
  const [methods, opts, unrecorded] = await Promise.all([getPayMethods(shop.id, true), shopOptions(), getUnrecorded(shop.id)]);
  if (!methods) return <NeedSql n="135" />;
  return (
    <>
      <Link href="/bisnis/kasir" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading"><ArrowLeft className="h-4 w-4" /> Kasir</Link>
      <PageHeader eyebrow={shop.name} title="Pengaturan Kasir" desc="Atur cara bayar, kantong uangnya, dan desain nota Anda." />
      <Unrecorded data={unrecorded} setup />
      <div className="grid gap-5 lg:grid-cols-2">
        <MethodList methods={methods} pockets={opts.pockets} main={opts.pockets.find((p) => p.id === shop.pocket_id)?.label ?? null} />
        <ShiftRule on={shop.pos?.require_shift !== false} />
      </div>
      <NotaForm pos={shop.pos ?? {}} shop={{ name: shop.name, logo: shop.logo_url, address: shop.address, wa: shop.whatsapp }} />
    </>
  );
}
