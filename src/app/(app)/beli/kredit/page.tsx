import Link from "next/link";
import { Sparkles } from "lucide-react";
import { OrderButton } from "@/components/order-button";
import { PageHeader } from "@/components/ui";
import { aiQuota } from "@/lib/ai";
import { AI_CREDIT_COST, DEFAULT_MONTHLY_CREDITS, creditPacks } from "@/lib/ai-actions";
import { waCreditCost } from "@/lib/pro-ai";
import { rupiah } from "@/lib/format";
import { getAccount, getSettings } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Tambah Kredit AI" };

export default async function BuyCredits() {
  const [s, acc] = await Promise.all([getSettings(), getAccount()]);
  const packs = creditPacks(s);
  const pro = acc.tier === "pro";
  const q = pro && !isDemoMode ? await aiQuota(await createClient(), "ai_messages").catch(() => null) : null;
  const pool = s.ai_monthly_credits === null || s.ai_monthly_credits === "" ? null : Number(s.ai_monthly_credits ?? DEFAULT_MONTHLY_CREDITS);
  const best = packs.length ? packs.reduce((a, b) => (b.price / b.qty < a.price / a.qty ? b : a)) : null;

  return (
    <>
      <PageHeader show
        eyebrow="EClub Pro AI"
        title="Tambah Kredit AI"
        desc={`Pro AI sudah termasuk ${pool == null ? "kredit AI tanpa batas" : `${pool} kredit AI setiap bulan`} dan batas wajar harian. Kalau sedang butuh lebih, tambah kredit di sini: langsung bisa dipakai setelah pembayaran terkonfirmasi.`}
      />

      {!pro ? (
        <div className="card max-w-3xl p-6">
          <p className="text-sm text-ink">Kredit AI tambahan khusus member EClub Pro AI yang masih aktif.</p>
          <Link href="/beli/pro" className="btn-gold mt-4">
            <Sparkles className="h-4 w-4" /> Lihat EClub Pro AI
          </Link>
        </div>
      ) : (
        <>
          {q && (
            <div className="mb-5 grid max-w-3xl gap-3 sm:grid-cols-2">
              <div className="card p-4">
                <p className="text-xs font-bold tracking-wide text-muted uppercase">Kredit bulan ini</p>
                <p className="mt-1 text-2xl font-bold text-heading">{q.poolLeft == null ? "Tanpa batas" : `${q.poolLeft} / ${q.pool}`}</p>
                <p className="text-xs text-muted">Terisi lagi setiap tanggal 1.</p>
              </div>
              <div className="card p-4">
                <p className="text-xs font-bold tracking-wide text-muted uppercase">Kredit tambahan</p>
                <p className="mt-1 text-2xl font-bold text-heading">{q.balance}</p>
                <p className="text-xs text-muted">Dipakai setelah kredit bulanan atau batas harian habis.</p>
              </div>
            </div>
          )}
          <div className="grid max-w-3xl gap-4 md:grid-cols-3">
            {packs.map((p) => {
              const hot = best?.product === p.product && packs.length > 1;
              const off = p.list > p.price ? Math.round((1 - p.price / p.list) * 100) : 0;
              return (
                <section key={p.product} className={`relative flex flex-col rounded-2xl p-5 ${hot ? "bg-gradient-to-br from-brand-deep to-brand text-white shadow-lift" : "card"}`}>
                  {off > 0 && <span className={`absolute top-4 right-4 rounded-full px-2.5 py-1 text-[11px] font-bold ${hot ? "bg-gold text-brand-deep" : "bg-gold-soft text-brand"}`}>Hemat {off}%</span>}
                  <p className={`font-bold ${hot ? "text-gold" : "text-heading"}`}>{p.name}</p>
                  <p className={`mt-1 text-3xl font-bold ${hot ? "" : "text-heading"}`}>{p.qty.toLocaleString("id-ID")}</p>
                  <p className={`text-sm ${hot ? "text-white/70" : "text-muted"}`}>kredit AI</p>
                  <div className="mt-4">
                    {off > 0 && <p className={`text-sm line-through ${hot ? "text-white/60" : "text-muted"}`}>{rupiah(p.list)}</p>}
                    <p className={`text-xl font-bold ${hot ? "" : "text-heading"}`}>{rupiah(p.price)}</p>
                    <p className={`text-xs ${hot ? "text-white/70" : "text-muted"}`}>± {p.qty.toLocaleString("id-ID")} pesan atau {Math.floor(p.qty / AI_CREDIT_COST.ai_coach)} sesi coach</p>
                  </div>
                  <div className="mt-auto pt-5">
                    <OrderButton product={p.product} label={hot ? "Pilih paling hemat" : "Pilih"} className={`${hot ? "btn-gold" : "btn-ghost"} w-full py-3`} />
                  </div>
                </section>
              );
            })}
          </div>
          <ul className="mt-6 max-w-3xl space-y-1.5 text-sm text-ink">
            <li>• 1 kredit = 1 pesan (Teman Cerita, Jurnal, Bantu tulis) atau 1 foto nota.</li>
            <li>• Coach bisnis & Rapor AI memakai AI versi pintar: {AI_CREDIT_COST.ai_coach} kredit sekali pakai.</li>
            <li>• Pengingat pagi dan pesan suara tidak memotong kredit.</li>
            {waCreditCost(s) > 0 && <li>• Asisten WhatsApp: {waCreditCost(s)} kredit per pesan yang diproses (menu & stop pagi gratis).</li>}
            <li>• Kredit tambahan tidak hangus tiap bulan, berlaku selama langganan Pro AI Anda aktif.</li>
            <li>• Harga sudah harga promo, jadi kupon tidak berlaku untuk Kredit AI.</li>
          </ul>
        </>
      )}
    </>
  );
}
