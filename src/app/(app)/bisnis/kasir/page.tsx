import Link from "next/link";
import { redirect } from "next/navigation";
import { QrCode } from "lucide-react";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { getAccount, isAdmin } from "@/lib/plans";
import { bizV2Ready, getCustomers, getMyShop } from "@/lib/shop-server";
import { getBooks, getPockets } from "@/lib/finance-server";
import { Pos } from "./pos";

export const metadata = { title: "Kasir · Bisnisku" };

export default async function KasirPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ ready, shop, products }, account, sp] = await Promise.all([getMyShop(), getAccount(), searchParams]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) redirect("/bisnis");
  if (!(account.plan === "plus" || isAdmin(account.role))) return <BizPitch />;
  if (!(await bizV2Ready())) return <NeedSql n="057" />;
  const [customers, pockets, books] = await Promise.all([getCustomers(300), getPockets(), getBooks()]);
  const bookName = (id?: string | null) => (id ? books.find((b) => b.id === id)?.name ?? "Buku" : "Pribadi");
  const opts = pockets
    .filter((p) => p.own !== false || p.book_id)
    .sort((a, b) => Number(b.wallet === "business") - Number(a.wallet === "business"))
    .map((p) => ({ id: p.id, label: `${p.name} · ${p.wallet === "business" ? bookName(p.book_id) : "Pribadi"}`, business: p.wallet === "business" }));
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <div>
          <p className="eyebrow">Bisnisku</p>
          <h1 className="text-2xl font-bold text-heading">Kasir</h1>
        </div>
        <Link href="/kartu" className="hidden text-xs font-semibold text-muted hover:text-brand sm:flex sm:items-center sm:gap-1"><QrCode className="h-4 w-4" /> Pembeli member? Pindai kartunya</Link>
      </div>
      <Pos
        shop={{ name: shop.name, disc_free: shop.disc_free, disc_plus: shop.disc_plus, disc_pro: shop.disc_pro, whatsapp: shop.whatsapp }}
        products={products}
        customers={customers ?? []}
        pockets={opts}
        defaultPocket={shop.pocket_id}
        initialMember={sp.m}
      />
      <p className="mt-6 text-center text-xs text-muted print:hidden">Penjualan dari Kasir otomatis tercatat di Keuangan, jadi tidak perlu dicatat ulang di Catat.</p>
    </>
  );
}
