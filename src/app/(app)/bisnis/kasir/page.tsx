import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarClock, QrCode, Settings } from "lucide-react";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { getAccount, isAdmin } from "@/lib/plans";
import { bizV2Ready, canShop, getCustomers, getMyShop } from "@/lib/shop-server";
import { SITE } from "@/lib/share";
import { NoAccess } from "@/components/shop/no-access";
import { getBooks, getPockets } from "@/lib/finance-server";
import { StartShift } from "@/components/shift/my-shift";
import { getMyShift, getPayMethods } from "@/lib/shift-server";
import { clockAt } from "@/lib/shift";
import { shopZone } from "@/lib/shop-profile";
import { Pos } from "./pos";

export const metadata = { title: "Kasir · Bisnisku" };

export default async function KasirPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [{ ready, shop, products, access }, account, sp] = await Promise.all([getMyShop(), getAccount(), searchParams]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) redirect("/bisnis");
  if (access.owner ? !(account.plan === "plus" || isAdmin(account.role)) : !canShop(access, "kasir")) return access.owner ? <BizPitch /> : <NoAccess what="Kasir" />;
  if (!(await bizV2Ready())) return <NeedSql n="057" />;
  const [customers, pockets, books, methods, my] = await Promise.all([getCustomers(300), access.owner ? getPockets() : Promise.resolve([]), access.owner ? getBooks() : Promise.resolve([]), getPayMethods(shop.id), getMyShift()]);
  const bookName = (id?: string | null) => (id ? books.find((b) => b.id === id)?.name ?? "Buku" : "Pribadi");
  const opts = pockets
    .filter((p) => p.own !== false || p.book_id)
    .sort((a, b) => Number(b.wallet === "business") - Number(a.wallet === "business"))
    .map((p) => ({ id: p.id, label: `${p.name} · ${p.wallet === "business" ? bookName(p.book_id) : "Pribadi"}`, business: p.wallet === "business" }));
  // Kasir baru (SQL 135): cara bayar per kantong, shift, nota. methods null = SQL belum dijalankan, Kasir lama tetap jalan.
  const zone = shopZone(shop.province);
  const place = my?.shops.find((s) => s.id === shop.id);
  const running = my?.running ?? null;
  const here = running?.shop_id === shop.id ? running : null;
  const day = place?.mine_days.find((d) => !d.done && Date.parse(d.starts) - Date.now() < 3 * 3600_000);
  const dayName = place?.plans.find((p) => p.id === day?.plan)?.name;
  const mustStart = !!methods && !access.owner && shop.pos?.require_shift !== false && !here;
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <div>
          <p className="eyebrow">Bisnisku</p>
          <h1 className="text-2xl font-bold text-heading">Kasir</h1>
        </div>
        <div className="flex items-center gap-3">
        {methods && access.owner && <Link href="/bisnis/kasir/pengaturan" className="flex items-center gap-1 text-xs font-semibold text-muted hover:text-brand"><Settings className="h-4 w-4" /> Cara bayar &amp; nota</Link>}
        <Link href="/kartu" className="hidden text-xs font-semibold text-muted hover:text-brand sm:flex sm:items-center sm:gap-1"><QrCode className="h-4 w-4" /> Pembeli member? Pindai kartunya</Link>
        </div>
      </div>
      {here && (
        <Link href="/shift" className="mb-4 flex items-center gap-2 rounded-2xl border border-success/30 bg-success/5 px-4 py-2.5 text-sm print:hidden">
          <span className="h-2 w-2 animate-pulse rounded-full bg-success" />
          <span className="min-w-0 flex-1 truncate text-heading"><b>{here.user_name.split(" ")[0]}</b> · shift {here.plan_name} sejak {clockAt(here.started_at, zone.tz)}</span>
          <span className="shrink-0 text-xs font-semibold text-brand">Uang laci &amp; selesai</span>
        </Link>
      )}
      {methods && place && !here && !running && (
        <section className={`card mb-4 p-4 print:hidden ${mustStart ? "mx-auto max-w-md text-center" : ""}`}>
          <p className="flex items-center gap-2 text-sm font-bold text-heading"><CalendarClock className="h-4 w-4 text-gold" /> {mustStart ? "Mulai shift dulu, ya" : "Mau uang lacinya ikut dihitung? Mulai shift."}</p>
          {mustStart && <p className="mb-3 mt-1 text-left text-sm text-muted">Supaya penjualan hari ini tercatat atas nama Anda.</p>}
          <div className="mt-2"><StartShift shop={place} planId={day?.plan ?? null} label={dayName ? `Mulai shift ${dayName}` : "Mulai shift"} compact={!mustStart} /></div>
        </section>
      )}
      {mustStart && running && <p className="card mx-auto max-w-md p-5 text-center text-sm text-muted">Anda masih bertugas di <b className="text-heading">{running.shop_name}</b>. <Link href="/shift" className="font-semibold text-brand">Selesaikan shift itu dulu</Link>, lalu mulai di sini.</p>}
      {!mustStart && <Pos
        setup={methods ? { methods, paper: shop.pos?.paper === 80 ? 80 : 58, receipt: { name: shop.name, whatsapp: shop.whatsapp, address: shop.address, tz: zone.tz, zone: zone.label, footer: shop.pos?.footer, reviewUrl: shop.published && shop.profile !== undefined ? `${SITE}/toko/${shop.slug}` : null } } : null}
        shop={{ name: shop.name, reviewUrl: shop.published && shop.profile !== undefined ? `${SITE}/toko/${shop.slug}` : null, disc_free: shop.disc_free, disc_plus: shop.disc_plus, disc_pro: shop.disc_pro, whatsapp: shop.whatsapp }}
        products={products}
        customers={customers ?? []}
        pockets={opts}
        defaultPocket={shop.pocket_id}
        initialMember={sp.m}
        operatorNote={access.owner ? undefined : "Uang otomatis tercatat ke buku usaha pemilik, bila pemilik sudah memilih kantong buku usaha di Pengaturan toko."}
      />}
      <p className="mt-6 text-center text-xs text-muted print:hidden">Penjualan dari Kasir otomatis tercatat di Keuangan, jadi tidak perlu dicatat ulang di Catat.</p>
    </>
  );
}
