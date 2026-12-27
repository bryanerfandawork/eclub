import { Info } from "@/components/info";
import Link from "next/link";
import { Go } from "@/components/go";
import { Network } from "lucide-react";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { getAccount, isAdmin } from "@/lib/plans";
import { getMyShop } from "@/lib/shop-server";
import { getBooks } from "@/lib/finance-server";
import { getMyWorkspaces } from "@/lib/team";
import { getShopLinks } from "@/lib/biz-connect-server";
import { shopOptions } from "@/lib/shop-options";
import { ConnectForm } from "./connect-form";

export const metadata = { title: "Terhubung · Bisnisku" };

export default async function TerhubungPage() {
  const [{ ready, shop, access }, account] = await Promise.all([getMyShop(), getAccount()]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) return <Go to="/bisnis" />;
  if (!access.owner) return <Go to="/bisnis" />;
  if (!(account.plan === "plus" || isAdmin(account.role))) return <BizPitch />;
  const [links, books, ws, opts] = await Promise.all([getShopLinks(shop.id), getBooks(), getMyWorkspaces(), shopOptions()]);
  if (links === null) return <NeedSql n="107" />;
  const acts = ws.filter((w) => w.role === "owner" || w.role === "admin" || links.some((l) => l.kind === "activity" && l.ref_id === w.id) || w.id === shop.workspace_id).map((w) => ({ id: w.id, name: w.name, sub: w.role === "owner" ? undefined : "Pengelola" }));
  const bk = books.filter((b) => b.kind === "business" && b.status === "active" && (b.role === "owner" || b.role === "manager")).map((b) => ({ id: b.id, name: b.name, sub: b.mine ? undefined : `milik ${b.owner_name ?? "orang lain"}` }));
  return (
    <>
      <div className="mb-5">
        <p className="eyebrow">Bisnisku</p>
        <h1 className="text-2xl font-bold text-heading">Hubungkan semua bagian bisnis<Info>Satu bisnis bisa dikerjakan banyak tim dan dicatat di banyak buku. Setelah terhubung, stok, produksi, keuangan, gaji, dan laporan saling mengisi sendiri. <Link href="/bisnis/alur" className="inline-flex items-center gap-1 font-semibold text-brand"><Network className="h-3.5 w-3.5" /> Lihat peta alurnya</Link></Info></h1>
      </div>
      <ConnectForm managed={!!shop.managed_only} auto={shop.auto_produce !== false} channels={shop.alert_channels ?? ["push", "wa"]} acts={acts} books={bk} links={links} main={shop.workspace_id ?? null} pockets={opts.pockets} dreams={opts.dreams} pocket={shop.pocket_id ?? null} dream={shop.dream_id ?? null} />
    </>
  );
}
