import { getBookTotals } from "@/lib/book-debts-server";
import { getShopDebtBook } from "@/lib/payroll-server";
import Link from "next/link";
import { Go } from "@/components/go";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, BookOpen, Clock, Crown, Receipt, ShoppingBag, Store, TrendingUp, Users } from "lucide-react";
import { BizPitch } from "@/components/shop/biz-pitch";
import { BizAiCard } from "@/components/shop/biz-ai";
import { NeedSql } from "@/components/shop/need-sql";
import { getAccount, isAdmin } from "@/lib/plans";
import { bizV2Ready, getMyShop } from "@/lib/shop-server";
import { canShop } from "@/lib/shop-server";
import { NoAccess } from "@/components/shop/no-access";
import { bizReport, periodOf } from "@/lib/biz-report";
import { rupiah, todayJakarta } from "@/lib/format";
import { qtyLabel } from "@/lib/shop";
import { SplitCard } from "@/components/biz/split-card";
import { estimateTax, splitOf, TAX_NOTE } from "@/lib/biz-connect";
import { ytdRevenue } from "@/lib/biz-connect-server";
import { getBooks, getPockets } from "@/lib/finance-server";
import { getDreams } from "@/lib/data";
import { getAmalanMode } from "@/lib/amalan-server";

export const metadata = { title: "Laporan · Bisnisku" };

const pc = (x: number) => `${Math.round(x * 100)}%`;

export default async function LaporanBisnisPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const [{ ready, shop, access }, account, sp] = await Promise.all([getMyShop(), getAccount(), searchParams]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) return <Go to="/bisnis" />;
  if (access.owner ? !(account.plan === "plus" || isAdmin(account.role)) : !canShop(access, "laporan")) return access.owner ? <BizPitch /> : <NoAccess what="Laporan" />;
  if (!(await bizV2Ready())) return <NeedSql n="057" />;
  const period = periodOf(sp.p);
  const owner = access.owner;
  const [r, ytd, pockets, books, dreams, mode] = await Promise.all([
    bizReport(period),
    ytdRevenue(shop.id, period.to.slice(0, 4)),
    owner ? getPockets() : Promise.resolve([]),
    owner ? getBooks() : Promise.resolve([]),
    owner ? getDreams() : Promise.resolve([]),
    owner ? getAmalanMode() : Promise.resolve(null),
  ]);
  const debtBook = owner ? await getShopDebtBook(shop.id) : null;
  const debts = debtBook ? await getBookTotals(debtBook) : null;
  const profitBefore = r.net ?? r.now.gross;
  const tax = estimateTax({ form: shop.legal_form ?? "perorangan", revenue: r.now.revenue, profit: profitBefore, ytdRevenue: ytd, customRate: shop.tax_rate ?? null });
  const afterTax = profitBefore - tax.amount;
  const manages = (id?: string | null) => !id || books.some((b) => b.id === id && (b.role === "owner" || b.role === "manager"));
  const bookName = (id?: string | null) => books.find((b) => b.id === id)?.name ?? "Buku";
  const fromOpts = pockets.filter((p) => p.wallet === "business" && manages(p.book_id)).map((p) => ({ id: p.id, label: `${p.name} · ${p.book_id ? bookName(p.book_id) : "Usaha"}` }));
  const personalOpts = pockets.filter((p) => !p.book_id && p.own !== false && p.wallet === "personal").map((p) => ({ id: p.id, label: p.name }));
  const dreamOpts = dreams.filter((d) => d.status !== "achieved").map((d) => ({ id: d.id, label: d.title }));
  const thisMonth = todayJakarta().slice(0, 7);
  const lastMonth = new Date(Date.parse(`${thisMonth}-01T00:00:00Z`) - 86_400_000).toISOString().slice(0, 7);
  const tabs = [
    { k: thisMonth, l: "Bulan ini" },
    { k: lastMonth, l: "Bulan lalu" },
    { k: "7", l: "7 hari" },
    { k: "30", l: "30 hari" },
    { k: "90", l: "90 hari" },
  ];
  const maxDay = Math.max(1, ...r.days.map((d) => d.revenue));
  const showDays = r.days.length <= 31 ? r.days : r.days.filter((_, i) => i % Math.ceil(r.days.length / 31) === 0);

  return (
    <>
      <div className="mb-4">
        <p className="eyebrow">Bisnisku</p>
        <h1 className="text-2xl font-bold text-heading">Laporan usaha</h1>
        <p className="mt-1 text-sm text-muted">Dari semua penjualan Kasir dan etalase online yang selesai. {period.label}.</p>
      </div>
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {tabs.map((t) => (
          <Link key={t.k} href={`/bisnis/laporan?p=${t.k}`} className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold ${period.key === t.k ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>{t.l}</Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card col-span-2 p-5 lg:col-span-1">
          <TrendingUp className="h-5 w-5 text-gold" />
          <p className="mt-2 text-2xl font-extrabold text-heading">{rupiah(r.now.revenue)}</p>
          <p className="text-xs text-muted">Omzet · {r.now.count} transaksi</p>
          {r.growth != null && (
            <p className={`mt-1 flex items-center gap-1 text-xs font-bold ${r.growth >= 0 ? "text-success" : "text-danger"}`}>
              {r.growth >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}{pc(Math.abs(r.growth))} dari periode sebelumnya
            </p>
          )}
        </div>
        <Stat label="Laba kotor" value={rupiah(r.now.gross)} sub={`Margin ${pc(r.margin)} · modal ${rupiah(r.now.cost)}`} tone={r.now.gross >= 0 ? "text-success" : "text-danger"} />
        <Stat label="Perkiraan laba bersih" value={r.net != null ? rupiah(r.net) : "–"} sub={r.book ? `Setelah biaya ${rupiah(r.book.op)}` : "Pilih kantong utama toko"} tone={r.net == null ? "text-muted" : r.net >= 0 ? "text-success" : "text-danger"} />
        <Stat label="Rata-rata / transaksi" value={rupiah(Math.round(r.avg))} sub={r.busyHour != null ? `Paling ramai jam ${r.busyHour}.00` : "Belum ada transaksi"} />
      </div>

      {debts && (debts.lend > 0 || debts.owe + debts.payroll > 0) && (
        <Link href={`/keuangan/tagihan?b=${debtBook}`} className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-white p-4 text-sm hover:border-brand/40">
          <span className="text-muted">Belum dibayar pelanggan <b className="text-success">{rupiah(debts.lend)}</b> · Belum Anda bayar <b className="text-danger">{rupiah(debts.owe + debts.payroll)}</b></span>
          <span className="font-semibold text-brand">Lihat Tagihan &amp; Piutang</span>
        </Link>
      )}

      {r.noCost > 0 && (
        <Link href="/bisnis/produk" className="mt-4 flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold-soft p-4 text-sm hover:border-brand/40">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <span><b className="text-heading">{r.noCost} produk belum diisi modal.</b> <span className="text-muted">Isi modal per item supaya laba per produk akurat.</span></span>
        </Link>
      )}

      <div className="mt-5"><BizAiCard period={period.key} label={period.label} /></div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="font-bold text-heading">Omzet per hari</h2>
          {r.now.count === 0 ? (
            <p className="mt-3 rounded-xl bg-paper p-4 text-sm text-muted">Belum ada penjualan di periode ini. Mulai dari <Link href="/bisnis/kasir" className="font-semibold text-brand">Kasir</Link> atau bagikan link etalase.</p>
          ) : (
            <div className="mt-4 flex h-40 items-end gap-[3px]">
              {showDays.map((d) => (
                <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end">
                  <div className="rounded-t bg-brand/80 transition group-hover:bg-brand" style={{ height: `${Math.max(d.revenue ? 4 : 1, (d.revenue / maxDay) * 100)}%` }} />
                  <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-heading px-1.5 py-0.5 text-[10px] text-white group-hover:block">{d.date.slice(8)}: {rupiah(d.revenue)}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-paper p-3"><p className="flex items-center gap-1.5 text-xs text-muted"><Receipt className="h-3.5 w-3.5" /> Kasir</p><p className="font-bold text-heading">{rupiah(r.byChannel.pos.revenue)}</p><p className="text-xs text-muted">{r.byChannel.pos.count} transaksi</p></div>
            <div className="rounded-xl bg-paper p-3"><p className="flex items-center gap-1.5 text-xs text-muted"><Store className="h-3.5 w-3.5" /> Etalase online</p><p className="font-bold text-heading">{rupiah(r.byChannel.online.revenue)}</p><p className="text-xs text-muted">{r.byChannel.online.count} pesanan</p></div>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-bold text-heading">Laba rugi singkat</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <Line k="Omzet" v={rupiah(r.now.revenue)} />
            <Line k="Modal barang terjual" v={`-${rupiah(r.now.cost)}`} />
            <Line k="Laba kotor" v={rupiah(r.now.gross)} bold />
            {r.book ? (
              <>
                {r.book.opex.slice(0, 5).map(([k, v]) => <Line key={k} k={k} v={`-${rupiah(v)}`} muted />)}
                <Line k="Laba bersih (perkiraan)" v={rupiah(r.net ?? 0)} bold tone={(r.net ?? 0) >= 0 ? "text-success" : "text-danger"} />
                <Line k={`Perkiraan pajak (${tax.rateText})`} v={`-${rupiah(tax.amount)}`} muted />
                <Line k="Laba setelah pajak" v={rupiah(afterTax)} bold tone={afterTax >= 0 ? "text-success" : "text-danger"} />
              </>
            ) : (
              <p className="rounded-xl bg-paper p-3 text-xs text-muted">Pilih <b>kantong utama</b> di <Link href="/bisnis/toko" className="font-semibold text-brand">Pengaturan toko</Link> supaya biaya sewa, gaji, dll. dari buku usaha ikut dihitung.</p>
            )}
          </dl>
          {r.book && (
            <Link href={`/keuangan/laba-rugi?b=${r.book.id}`} className="btn-ghost mt-4 w-full text-sm"><BookOpen className="h-4 w-4" /> Laporan keuangan lengkap</Link>
          )}
          {r.discount > 0 && <p className="mt-3 text-xs text-muted">Diskon diberikan {rupiah(r.discount)} · {r.memberOrders} transaksi member EClub ({rupiah(r.memberRevenue)}).</p>}
        </section>
      </div>

      {owner && (
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <SplitCard base={afterTax} rows={splitOf(shop.split, mode)} period={period.label} from={fromOpts} personal={personalOpts} dreams={dreamOpts} defaultFrom={shop.pocket_id} managed={!!shop.managed_only} />
          </div>
          <section className="card p-5">
            <h2 className="font-bold text-heading">Perkiraan pajak</h2>
            <p className="mt-2 text-2xl font-extrabold text-heading">{rupiah(tax.amount)}</p>
            <p className="text-sm font-semibold text-brand">{tax.label}</p>
            <ul className="mt-2 space-y-1 text-xs text-muted">{tax.lines.map((l) => <li key={l}>• {l}</li>)}</ul>
            <p className="mt-2 text-[11px] text-muted">{TAX_NOTE}</p>
            <Link href="/bisnis/legal" className="btn-ghost mt-3 w-full text-sm">Atur bentuk usaha & izin</Link>
          </section>
        </div>
      )}

      {(r.payMethods.length > 0 || r.shifts.length > 0) && (
        <section className="card mt-5 p-5">
          <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-heading">Shift, kasir &amp; cara bayar</h2><Link href="/bisnis/shift" className="text-sm font-semibold text-brand">Semua shift</Link></div>
          <div className="mt-3 grid gap-5 text-sm sm:grid-cols-3">
            <div><p className="text-xs font-semibold text-muted">Cara bayar</p><ul className="mt-1 space-y-1">{r.payMethods.map(([k, v]) => <li key={k} className="flex justify-between gap-3"><span className="truncate text-heading">{k}</span><b>{rupiah(v)}</b></li>)}</ul></div>
            <div><p className="text-xs font-semibold text-muted">Per kasir</p><ul className="mt-1 space-y-1">{r.cashiers.map((c) => <li key={c.name} className="flex justify-between gap-3"><span className="truncate text-heading">{c.name} <span className="text-xs text-muted">{c.count}x</span></span><b>{rupiah(c.total)}</b></li>)}</ul></div>
            <div><p className="text-xs font-semibold text-muted">Per shift</p>{r.shifts.length ? <ul className="mt-1 space-y-1">{r.shifts.map((s) => <li key={s.name} className="flex justify-between gap-3"><span className="truncate text-heading">{s.name} <span className="text-xs text-muted">{s.count}x{s.late ? `, terlambat ${s.late}x` : ""}</span></span><b>{rupiah(s.sales)}</b></li>)}</ul> : <p className="mt-1 text-xs text-muted">Belum ada shift selesai.</p>}</div>
          </div>
          {r.cashDiff.checked > 0 && <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-xs text-muted">Uang laci dihitung {r.cashDiff.checked}x: {r.cashDiff.off.length ? <b className="text-danger">{r.cashDiff.off.length}x tidak pas, total {rupiah(r.cashDiff.total)}</b> : <b className="text-success">semuanya pas</b>}</p>}
        </section>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-bold text-heading"><ShoppingBag className="h-4 w-4 text-gold" /> Produk</h2>
          {r.topProducts.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Belum ada produk terjual.</p>
          ) : (
            <table className="mt-3 w-full text-sm">
              <thead><tr className="text-left text-xs text-muted"><th className="pb-2 font-medium">Produk</th><th className="pb-2 text-right font-medium">Terjual</th><th className="pb-2 text-right font-medium">Omzet</th><th className="pb-2 text-right font-medium">Laba</th></tr></thead>
              <tbody className="divide-y divide-line">
                {r.topProducts.slice(0, 10).map((p) => (
                  <tr key={p.name} className="align-top">
                    <td className="py-2 pr-2 font-semibold text-heading">{p.name}{p.variants.length > 0 && <span className="block text-[11px] font-normal text-muted">{p.variants.slice(0, 6).map(([k, n]) => `${k}: ${qtyLabel(n)}`).join(" · ")}{p.variants.length > 6 ? ` · +${p.variants.length - 6} lagi` : ""}</span>}</td>
                    <td className="py-2 text-right text-muted">{qtyLabel(Math.round(p.qty * 100) / 100)}</td>
                    <td className="py-2 text-right">{rupiah(Math.round(p.revenue))}</td>
                    <td className={`py-2 text-right font-semibold ${p.profit >= 0 ? "text-success" : "text-danger"}`}>{p.cost ? `${pc(p.margin)}` : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-bold text-heading"><Users className="h-4 w-4 text-gold" /> Pelanggan</h2>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-xl bg-paper p-2"><p className="font-bold text-heading">{r.customers}</p><p className="text-[11px] text-muted">total</p></div>
            <div className="rounded-xl bg-paper p-2"><p className="font-bold text-heading">{r.newCustomers}</p><p className="text-[11px] text-muted">baru</p></div>
            <div className="rounded-xl bg-paper p-2"><p className="font-bold text-heading">{r.repeat}</p><p className="text-[11px] text-muted">belanja lagi</p></div>
          </div>
          {r.topCustomers.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm">
              {r.topCustomers.map((c, i) => <li key={i} className="flex justify-between"><span className="flex items-center gap-1 text-heading">{i === 0 && <Crown className="h-3.5 w-3.5 text-gold" />}{c.name}</span><span className="font-semibold">{rupiah(c.total)}</span></li>)}
            </ul>
          )}
          <h3 className="mt-5 flex items-center gap-2 text-sm font-bold text-heading"><Clock className="h-4 w-4 text-gold" /> Uang masuk ke</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {r.byPocket.length ? r.byPocket.map(([k, v]) => <li key={k} className="flex justify-between"><span className="text-muted">{k}</span><span className="font-semibold text-heading">{rupiah(v)}</span></li>) : <li className="text-muted">–</li>}
          </ul>
          <p className="mt-4 text-xs text-muted">Nilai stok saat ini {rupiah(r.stockValue)}{r.lowStock.length ? ` · ${r.lowStock.length} produk menipis` : ""}. <Link href="/bisnis/stok" className="font-semibold text-brand">Lihat stok</Link></p>
        </section>
      </div>
    </>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 text-lg font-extrabold lg:text-xl ${tone ?? "text-heading"}`}>{value}</p>
      <p className="text-[11px] text-muted">{sub}</p>
    </div>
  );
}
function Line({ k, v, bold, muted, tone }: { k: string; v: string; bold?: boolean; muted?: boolean; tone?: string }) {
  return (
    <div className={`flex justify-between gap-3 ${bold ? "border-t border-line pt-2 font-bold" : ""}`}>
      <dt className={muted ? "pl-3 text-muted" : "text-heading"}>{k}</dt>
      <dd className={tone ?? (muted ? "text-muted" : "text-heading")}>{v}</dd>
    </div>
  );
}
