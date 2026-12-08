import Link from "next/link";
import { AlertTriangle, ArrowRight, Receipt, ScanLine, Store } from "lucide-react";
import { bizV2Ready, countNewOrders, getDoneOrders, getMyShop, isBusinessOwner } from "@/lib/shop-server";
import { lowStock } from "@/lib/shop";
import { rupiah, todayJakarta } from "@/lib/format";

/** Kartu kecil Bisnisku di Home: hanya untuk pemilik usaha. */
export async function BizHomeCard() {
  const [{ shop, products }, owner] = await Promise.all([getMyShop(), isBusinessOwner()]);
  if (!shop) {
    if (!owner) return null;
    return (
      <Link href="/bisnis" className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-soft hover:border-gold">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gold-soft text-brand"><Store className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1 text-sm">
          <b className="block text-heading">Bisnisku</b>
          <span className="text-muted">Usaha Anda sudah jalan. Pakai Kasir, stok & laporan laba yang otomatis masuk Keuangan.</span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
      </Link>
    );
  }
  const today = todayJakarta();
  const [ready, newOrders] = await Promise.all([bizV2Ready(), countNewOrders()]);
  const orders = ready ? await getDoneOrders(today, today) : [];
  const omzet = orders.reduce((n, o) => n + o.total, 0);
  const low = products.filter(lowStock);
  return (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-soft">
      <div className="flex items-center justify-between">
        <Link href="/bisnis" className="flex items-center gap-2 font-bold text-heading hover:text-brand"><Store className="h-4 w-4 text-brand" /> Bisnisku · {shop.name}</Link>
        <Link href="/bisnis/laporan" className="text-xs font-semibold text-brand">Laporan</Link>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <Link href="/bisnis/laporan?p=7" className="rounded-xl bg-paper p-2.5 hover:bg-gold-soft">
          <p className="text-base font-extrabold text-success">{rupiah(omzet)}</p>
          <p className="text-[11px] text-muted">omzet hari ini · {orders.length} trx</p>
        </Link>
        <Link href="/bisnis/pesanan?s=new" className="rounded-xl bg-paper p-2.5 hover:bg-gold-soft">
          <p className={`text-base font-extrabold ${newOrders ? "text-brand" : "text-heading"}`}>{newOrders}</p>
          <p className="flex items-center justify-center gap-1 text-[11px] text-muted"><Receipt className="h-3 w-3" /> pesanan baru</p>
        </Link>
        <Link href="/bisnis/stok" className="rounded-xl bg-paper p-2.5 hover:bg-gold-soft">
          <p className={`text-base font-extrabold ${low.length ? "text-danger" : "text-heading"}`}>{low.length}</p>
          <p className="flex items-center justify-center gap-1 text-[11px] text-muted">{low.length > 0 && <AlertTriangle className="h-3 w-3 text-danger" />} stok menipis</p>
        </Link>
      </div>
      <Link href="/bisnis/kasir" className="btn-primary mt-3 w-full py-2.5 text-sm"><ScanLine className="h-4 w-4" /> Buka Kasir</Link>
    </section>
  );
}
