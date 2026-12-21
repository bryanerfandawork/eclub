import Link from "next/link";
import { redirect } from "next/navigation";
import { Info, Landmark, Scale } from "lucide-react";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { getAccount, isAdmin } from "@/lib/plans";
import { getMyShop } from "@/lib/shop-server";
import { getShopLinks, ytdRevenue } from "@/lib/biz-connect-server";
import { bizReport, periodOf } from "@/lib/biz-report";
import { PERMIT_NOTE, TAX_NOTE, estimateTax, legalLabel, permitsFor } from "@/lib/biz-connect";
import { categoryInfo } from "@/lib/shop";
import { rupiah, todayJakarta } from "@/lib/format";
import { LegalAiCard, LegalForm, PermitList } from "./legal-client";

export const metadata = { title: "Legal & Pajak · Bisnisku" };

export default async function LegalPage() {
  const [{ ready, shop, access }, account] = await Promise.all([getMyShop(), getAccount()]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) redirect("/bisnis");
  if (!access.owner) redirect("/bisnis");
  if (!(account.plan === "plus" || isAdmin(account.role))) return <BizPitch />;
  const today = todayJakarta();
  const [links, r, ytd] = await Promise.all([getShopLinks(shop.id), bizReport(periodOf()), ytdRevenue(shop.id, today.slice(0, 4))]);
  if (links === null) return <NeedSql n="107" />;
  const form = shop.legal_form ?? "perorangan";
  const profit = r.net ?? r.now.gross;
  const tax = estimateTax({ form, revenue: r.now.revenue, profit, ytdRevenue: ytd, customRate: shop.tax_rate ?? null });
  const permits = permitsFor(shop.category, form);
  return (
    <>
      <div className="mb-5">
        <p className="eyebrow">Bisnisku</p>
        <h1 className="text-2xl font-bold text-heading">Legal & pajak</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">Usaha yang legal lebih dipercaya pembeli, mitra, dan bank. Di sini Anda melihat perkiraan pajak dari angka usaha, dan checklist izin sesuai kategori {categoryInfo(shop.category).label.toLowerCase()}.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-bold text-heading"><Landmark className="h-4 w-4 text-gold" /> Perkiraan pajak · {r.period.label}</h2>
          <p className="mt-1 text-xs text-muted">{legalLabel(form)}{shop.legal_year ? ` · sejak ${shop.legal_year}` : ""}</p>
          <p className="mt-3 text-3xl font-extrabold text-heading">{rupiah(tax.amount)}</p>
          <p className="text-sm font-semibold text-brand">{tax.label} · {tax.rateText}</p>
          <ul className="mt-3 space-y-1.5 text-sm text-heading">{tax.lines.map((l) => <li key={l}>• {l}</li>)}</ul>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-paper p-2"><p className="font-bold text-heading">{rupiah(r.now.revenue)}</p><p className="text-muted">omzet bulan ini</p></div>
            <div className="rounded-xl bg-paper p-2"><p className="font-bold text-heading">{rupiah(profit)}</p><p className="text-muted">laba (perkiraan)</p></div>
            <div className="rounded-xl bg-paper p-2"><p className="font-bold text-heading">{rupiah(ytd)}</p><p className="text-muted">omzet tahun ini</p></div>
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {TAX_NOTE}</p>
          <div className="mt-4 border-t border-line pt-4"><LegalForm form={form} year={shop.legal_year ?? null} rate={shop.tax_rate ?? null} /></div>
          <Link href="/bisnis/laporan#bagi-laba" className="btn-ghost mt-3 w-full text-sm">Lihat usulan zakat & pembagian laba</Link>
        </section>

        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-bold text-heading"><Scale className="h-4 w-4 text-gold" /> Checklist perizinan</h2>
          <p className="mt-1 text-xs text-muted">Centang yang sudah Anda punya. Ketuk &quot;Urus&quot; untuk membuka situs resminya.</p>
          <PermitList permits={permits} state={shop.permits ?? {}} />
          <p className="mt-2 flex items-start gap-1.5 text-[11px] text-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {PERMIT_NOTE}</p>
        </section>
      </div>

      <div className="mt-5"><LegalAiCard /></div>
    </>
  );
}
