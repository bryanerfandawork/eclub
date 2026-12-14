import { payAuto } from "@/lib/payments/mutasiku";
import { Check, Sparkles } from "lucide-react";
import { OrderButton } from "@/components/order-button";
import { PageHeader } from "@/components/ui";
import { rupiah } from "@/lib/format";
import { couponInfo, getAccount, getSettings } from "@/lib/plans";
import { PRO_PERKS, proFairUse } from "@/lib/pro-ai";

export const metadata = { title: "Beli EClub Pro AI" };

export default async function BuyPro() {
  const [s, acc] = await Promise.all([getSettings(), getAccount()]);
  const monthly = Number(s.pro_price_monthly) || 0;
  const yearly = Number(s.pro_price_yearly) || 0;
  const save = monthly && yearly ? Math.round((1 - yearly / (monthly * 12)) * 100) : 0;
  const c = couponInfo(s);
  const promo = !!c.code && c.pct > 0;
  return (
    <>
      <PageHeader eyebrow="EClub Pro AI" title="Pilih periode langganan" desc={`Keanggotaan tersendiri: semua fitur Plus sudah termasuk, ditambah asisten AI pribadi. Tidak perlu beli Plus terpisah. ${payAuto(s) ? "Bayar scan QRIS, aktif otomatis dalam hitungan detik." : "Bayar lewat QRIS atau transfer bank, aktif setelah pembayaran terkonfirmasi."}`} />
      {acc.tier === "pro" && acc.proUntil && (
        <p className="mb-5 max-w-3xl rounded-2xl bg-success/10 px-4 py-3 text-sm text-heading">
          ✨ Pro AI Anda aktif sampai <b>{new Date(acc.proUntil).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</b>. Membeli lagi akan menyambung masa aktifnya.
        </p>
      )}
      {acc.tier === "plus" && (
        <p className="mb-5 max-w-3xl rounded-2xl bg-paper px-4 py-3 text-sm text-heading">
          Anda member Plus. Pindah ke Pro AI berlaku mulai hari pembayaran: semua fitur Plus tetap jalan, ditambah asisten AI. Masa Plus Anda tidak terpotong: bila tanggal Plus lebih lama dari Pro AI, setelah Pro AI selesai Anda tetap Plus sampai tanggal itu.
        </p>
      )}
      {promo && (
        <p className="mb-5 max-w-3xl rounded-2xl border-2 border-dashed border-gold bg-gold-soft/60 px-4 py-3 text-sm text-heading">
          🎟️ Pakai kode kupon teman Anda, atau kode <b>{c.code}</b>, di halaman pembayaran untuk hemat <b>{c.pct}%</b>.
        </p>
      )}
      <div className="grid max-w-3xl gap-5 md:grid-cols-2">
        <section className="card flex flex-col p-6">
          <p className="font-bold text-heading">Bulanan</p>
          {promo && <p className="mt-2 text-sm text-muted line-through">{rupiah(monthly)}</p>}
          <p className={`${promo ? "" : "mt-2 "}text-3xl font-bold text-heading`}>{rupiah(promo ? c.after(monthly) : monthly)}</p>
          <p className="text-sm text-muted">per bulan{promo ? " dengan kupon" : ""}</p>
          <div className="mt-auto pt-6">
            <OrderButton product="plus_pro_monthly" label="Pilih bulanan" className="btn-ghost w-full py-3" />
          </div>
        </section>
        <section className="relative flex flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-brand-deep to-brand p-6 text-white shadow-lift">
          {save > 0 && <span className="absolute top-5 right-5 rounded-full bg-gold px-2.5 py-1 text-[11px] font-bold text-brand-deep">Hemat {save}%</span>}
          <p className="flex items-center gap-1.5 font-bold text-gold">
            <Sparkles className="h-4 w-4" /> Tahunan
          </p>
          {promo && <p className="mt-2 text-sm text-white/60 line-through">{rupiah(yearly)}</p>}
          <p className={`${promo ? "" : "mt-2 "}text-3xl font-bold`}>{rupiah(promo ? c.after(yearly) : yearly)}</p>
          <p className="text-sm text-white/70">
            per tahun{promo ? " dengan kupon" : ""}, setara {rupiah(Math.round((promo ? c.after(yearly) : yearly) / 12))}/bulan
          </p>
          <div className="mt-auto pt-6">
            <OrderButton product="plus_pro_yearly" label="Pilih tahunan" className="btn-gold w-full py-3" />
          </div>
        </section>
      </div>
      <ul className="mt-6 grid max-w-3xl gap-2 sm:grid-cols-2">
        {PRO_PERKS.map((p) => (
          <li key={p.title} className="flex items-start gap-2 text-sm text-ink">
            <span>{p.emoji}</span> <span><b className="text-heading">{p.title}.</b> {p.desc}</span>
          </li>
        ))}
        <li className="flex items-center gap-2 text-sm text-ink">
          <Check className="h-4 w-4 text-success" /> <b className="text-heading">Semua fitur EClub Plus sudah termasuk</b>
        </li>
        <li className="flex items-start gap-2 text-sm text-ink sm:col-span-2">
          <span>🔋</span> <span>{proFairUse(s)}</span>
        </li>
      </ul>
    </>
  );
}
