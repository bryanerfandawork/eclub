import Link from "next/link";
import { Go } from "@/components/go";
import { CalendarClock, Settings } from "lucide-react";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { bizV2Ready, canShop, getCustomers, getMyShop } from "@/lib/shop-server";
import { SITE } from "@/lib/share";
import { NoAccess } from "@/components/shop/no-access";
import { getBooks, getPockets } from "@/lib/finance-server";
import { StartShift } from "@/components/shift/my-shift";
import { getMyShift, getPayMethods, getUnrecorded } from "@/lib/shift-server";
import { clockAt } from "@/lib/shift";
import { shopZone } from "@/lib/shop-profile";
import { Unrecorded } from "@/components/shop/unrecorded";
import { orderTasksReady } from "@/lib/order-task-server";
import { aiConfigured } from "@/lib/ai";
import { getMe } from "@/lib/me";
import { receiptShop } from "@/lib/receipt";
import { CopyButton } from "@/components/agenda/copy-button";
import { Pos } from "./pos";

export const metadata = { title: "Kasir · Bisnisku" };

export default async function KasirPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ ready, shop, products, catalog, access }, account, sp] = await Promise.all([getMyShop(), getAccount(), searchParams]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) return <Go to="/bisnis" />;
  if (access.owner ? !(account.plan === "plus" || isAdmin(account.role)) : !canShop(access, "kasir")) return access.owner ? <BizPitch /> : <NoAccess what="Kasir" />;
  if (!(await bizV2Ready())) return <NeedSql n="057" />;
  const [customers, pockets, books, methods, my, me, unrecorded, itemNote, aiLimit] = await Promise.all([getCustomers(300), access.owner ? getPockets() : Promise.resolve([]), access.owner ? getBooks() : Promise.resolve([]), getPayMethods(shop.id), getMyShift(), getMe(), access.owner ? getUnrecorded(shop.id) : null, orderTasksReady(), aiConfigured() ? getLimit("ai_messages") : 0]);
  if (!methods) return <NeedSql n="135" />;
  const bookName = (id?: string | null) => (id ? books.find((b) => b.id === id)?.name ?? "Buku" : "Pribadi");
  const opts = pockets
    .filter((p) => p.own !== false || p.book_id)
    .sort((a, b) => Number(b.wallet === "business") - Number(a.wallet === "business"))
    .map((p) => ({ id: p.id, label: `${p.name} · ${p.wallet === "business" ? bookName(p.book_id) : "Pribadi"}` }));
  const zone = shopZone(shop.province);
  const place = my?.shops.find((s) => s.id === shop.id);
  const running = my?.running ?? null;
  const here = running?.shop_id === shop.id ? running : null;
  const day = place?.mine_days.find((d) => !d.done && Date.parse(d.starts) - Date.now() < 3 * 3600_000);
  const dayName = place?.plans.find((p) => p.id === day?.plan)?.name;
  const mustStart = !access.owner && shop.pos?.require_shift !== false && !here;
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <div>
          <p className="eyebrow">Bisnisku</p>
          <h1 className="text-2xl font-bold text-heading">Kasir</h1>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
        {shop.published && <CopyButton text={`${SITE}/toko/${shop.slug}`} label="Salin link toko" />}
        {access.owner && <Link href="/bisnis/kasir/pengaturan" className="flex items-center gap-1 text-xs font-semibold text-muted hover:text-brand"><Settings className="h-4 w-4" /> Cara bayar &amp; nota</Link>}
        </div>
      </div>
      {here && (
        <Link href="/shift" className="mb-4 flex items-center gap-2 rounded-2xl border border-success/30 bg-success/5 px-4 py-2.5 text-sm print:hidden">
          <span className="h-2 w-2 animate-pulse rounded-full bg-success" />
          <span className="min-w-0 flex-1 truncate text-heading"><b>{here.user_name.split(" ")[0]}</b> · shift {here.plan_name} sejak {clockAt(here.started_at, zone.tz)}</span>
          <span className="shrink-0 text-xs font-semibold text-brand">Uang laci &amp; selesai</span>
        </Link>
      )}
      {place && !here && !running && (
        <section className={`card mb-4 p-4 print:hidden ${mustStart ? "mx-auto max-w-md text-center" : ""}`}>
          <p className="flex items-center gap-2 text-sm font-bold text-heading"><CalendarClock className="h-4 w-4 text-gold" /> {mustStart ? "Mulai shift dulu, ya" : "Mau uang lacinya ikut dihitung? Mulai shift."}</p>
          {mustStart && <p className="mb-3 mt-1 text-left text-sm text-muted">Supaya penjualan hari ini tercatat atas nama Anda.</p>}
          <div className="mt-2"><StartShift shop={place} planId={day?.plan ?? null} label={dayName ? `Mulai shift ${dayName}` : "Mulai shift"} compact={!mustStart} /></div>
        </section>
      )}
      {mustStart && running && <p className="card mx-auto max-w-md p-5 text-center text-sm text-muted">Anda masih bertugas di <b className="text-heading">{running.shop_name}</b>. <Link href="/shift" className="font-semibold text-brand">Selesaikan shift itu dulu</Link>, lalu mulai di sini.</p>}
      <Unrecorded data={unrecorded} />
      {!mustStart && <Pos
        draftKey={`eclub_kasir_${shop.id}_${me.user?.id ?? ""}`}
        setup={{ methods, paper: shop.pos?.paper === 80 ? 80 : 58, receipt: receiptShop(shop, zone, shop.published && shop.profile !== undefined ? `${SITE}/toko/${shop.slug}` : null) }}
        shop={{ name: shop.name }}
        products={products}
        catalog={catalog}
        customers={customers ?? []}
        pockets={opts}
        initialMember={sp.m}
        owner={access.owner}
        itemNote={itemNote}
        ai={!aiConfigured() ? "off" : aiLimit === 0 ? "locked" : "on"}
      />}
      <p className="mt-6 text-center text-xs text-muted print:hidden">Semua penjualan otomatis tercatat di Keuangan. Salah input? <Link href="/bisnis/pesanan?s=done" className="font-semibold text-brand">Buka transaksinya</Link>.</p>
    </>
  );
}
