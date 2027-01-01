import { PromoBadge } from "@/components/promo-badge";
import Link from "next/link";
import { Check, Crown, Minus, Sparkles } from "lucide-react";
import { PRO_PERKS, proFairUse } from "@/lib/pro-ai";
import { WA_GROUP, waGroupsOn } from "@/lib/wa-group";
import { PageHeader } from "@/components/ui";
import { couponInfo, getAccount, getFeatures, getSettings, limitFor, quranOn, visibleFeatures, type PlanFeature } from "@/lib/plans";
import { ProPitch } from "@/components/ai/pro-pitch";
import { aiConfigured } from "@/lib/ai";
import { rupiah } from "@/lib/format";
import { getTrial } from "@/lib/trial";
import { TrialCard } from "@/components/trial-card";
import { SubCard } from "@/components/sub-card";
import { getSub } from "@/lib/sub-server";
import { subDate } from "@/lib/sub";
import { PARKIR_MOTOR, perDayPrice } from "@/lib/all-in-one";

export const metadata = { title: "Paket" };

function Cell({ f, limit }: { f: PlanFeature; limit: number | null }) {
  if (limit === 0) return <Minus className="mx-auto h-4 w-4 text-line" />;
  if (limit == null) return f.unit ? <span className="text-xs font-semibold text-heading sm:text-sm">Tanpa batas</span> : <Check className="mx-auto h-5 w-5 text-success" />;
  return (
    <span className="text-xs font-semibold text-heading sm:text-sm">
      {limit} {f.unit}
    </span>
  );
}

const PLUS_SHORT = [
  "Semua batas terbuka: mimpi, rencana, kebiasaan, kantong, dan tagihan",
  "Kerja tim: tugas rutin, bukti, ACC, catatan rapat, dan laporan PDF",
  "Bisnisku: kasir, stok, pesanan, laba, dan toko online",
  "Keuangan lengkap, kekayaan bersih, dan kas bersama",
  "Acara + Google Calendar, CV Saya, EClub Growth Compass lengkap (5 tes dan kesimpulannya), dan affiliate",
];

/** Bagian panjang dilipat, supaya pilihan paket langsung terlihat di HP (28 Des 2026). */
function Fold({ emoji, title, children }: { emoji: string; title: string; children: React.ReactNode }) {
  return (
    <details className="group mt-4">
      <summary className="card flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-4 font-bold text-heading [&::-webkit-details-marker]:hidden">
        <span aria-hidden>{emoji}</span>
        <span className="min-w-0 flex-1">{title}</span>
        <span className="text-sm font-semibold text-brand group-open:hidden">Lihat</span>
        <span className="hidden text-sm font-semibold text-muted group-open:inline">Tutup</span>
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

export default async function PlansPage() {
  const [features, settings, account, trial, sub] = await Promise.all([getFeatures(), getSettings(), getAccount(), getTrial(), getSub()]);
  const monthly = Number(settings.plus_price_monthly) || 0;
  const yearly = Number(settings.plus_price_yearly) || 0;
  const c = couponInfo(settings);
  const adminWa = String(settings.admin_whatsapp ?? "").replace(/[^\d]/g, "").replace(/^0/, "62");
  const supportHref = adminWa ? `https://wa.me/${adminWa}?text=${encodeURIComponent(`Halo Tim EClub, saya member ${account.tier === "pro" ? "Pro AI" : "Plus"}. Saya butuh bantuan:`)}` : null;
  const promo = !!c.code && c.pct > 0;
  const ai = aiConfigured();
  const contact = String(settings.upgrade_contact ?? "");
  const contactHref = /^\+?\d[\d\s-]{7,}$/.test(contact)
    ? `https://wa.me/${contact.replace(/[^\d]/g, "").replace(/^0/, "62")}?text=${encodeURIComponent("Halo EClub, saya ingin upgrade ke EClub Plus.")}`
    : /^https?:\/\//.test(contact)
      ? contact
      : null;

  const proM = Number(settings.pro_price_monthly) || 0;
  const proY = Number(settings.pro_price_yearly) || 0;
  const until = sub.endsAt ? ` · aktif sampai ${subDate(sub.endsAt)}` : "";
  const isPro = account.tier === "pro";
  const isPlus = account.tier === "plus";

  return (
    <>
      <PageHeader show
        eyebrow="Paket"
        title="Pilih cara Anda bertumbuh"
        desc={ai ? "Tiga keanggotaan, pilih satu: Free untuk memulai, Plus membuka semua fitur, Pro AI berisi semua fitur Plus ditambah asisten AI pribadi." : "Versi gratis untuk memulai. EClub Plus membuka semua fitur dan batas, supaya mimpi Anda benar-benar dikawal."}
      />
      <div className="mb-4 space-y-4">
        <SubCard sub={sub} ai={ai} />
        {trial.state === "eligible" && <TrialCard trial={trial} coupon={c} showLocked />}
      </div>
      <div className={`grid gap-4 ${ai ? "lg:grid-cols-3" : "md:grid-cols-2"}`}>
        <section data-tier="free" className={`card flex flex-col border-brand/30 p-6 ${account.plan === "free" ? "ring-2 ring-line" : ""}`}>
          <p className="eyebrow">EClub Free</p>
          <p className="mt-2 text-3xl font-bold text-heading">Gratis</p>
          <p className="mt-1 text-sm text-muted">Selamanya. Mimpi, Hari ini, Teman Tumbuh, catat keuangan, dan Growth Stage, dengan tampilan yang simpel.</p>
          {account.plan === "free" && <p className="mt-4 text-sm font-semibold text-brand">Paket Anda saat ini</p>}
        </section>

        <section data-tier="plus" className="relative flex flex-col overflow-hidden rounded-2xl bg-brand p-6 text-white shadow-lift">
          <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-gold/25 blur-3xl" />
          <p className="eyebrow flex items-center gap-1.5">
            <Crown className="h-3.5 w-3.5" /> EClub Plus
          </p>
          {promo && <p className="mt-2 text-sm text-white/60 line-through">{rupiah(monthly)} /bulan</p>}
          <p className={promo ? "text-3xl font-bold" : "mt-2 text-3xl font-bold"}>
            {rupiah(promo ? c.after(monthly) : monthly)}
            <span className="text-base font-medium text-white/60"> /bulan</span>
          </p>
          <p className="mt-1 text-sm text-white/70">atau {rupiah(promo ? c.after(yearly) : yearly)} per tahun{promo ? ` dengan kupon (kode ${c.code} atau kode teman, hemat ${c.pct}%)` : ""}</p>
          <ul className="mt-4 space-y-2 text-sm text-white/90">
            {PLUS_SHORT.map((t) => (
              <li key={t} className="flex gap-2"><span aria-hidden className="font-bold text-gold">✓</span> {t}</li>
            ))}
          </ul>
          {perDayPrice(promo ? c.after(yearly) : yearly) > 0 && (
            <p className="mt-2 text-sm font-semibold text-gold">
              Tahunan hanya {rupiah(perDayPrice(promo ? c.after(yearly) : yearly))} per hari{promo ? " dengan kupon" : ""}
              {perDayPrice(promo ? c.after(yearly) : yearly) < PARKIR_MOTOR ? ", lebih murah dari bayar parkir." : "."}
            </p>
          )}
          {account.plan === "free" && <PromoBadge tone="dark" className="mt-4" />}
          <div className="mt-auto pt-5">
            {isPlus ? (
              <>
                <p className="text-sm font-semibold text-gold">Paket Anda saat ini{until}</p>
                {sub.endsAt && <Link href="/beli/plus" className="btn-gold mt-3 w-full py-3">{sub.trial ? "Lanjutkan Plus" : "Perpanjang Plus"}</Link>}
                {supportHref && (
                  <a href={supportHref} target="_blank" rel="noopener noreferrer" className="mt-3 block text-center text-sm font-medium text-white/80 underline-offset-2 hover:underline">
                    Bantuan prioritas via WhatsApp
                  </a>
                )}
              </>
            ) : isPro ? (
              <>
                <p className="text-sm text-white/75">✓ Sudah termasuk di keanggotaan Pro AI Anda.</p>
                {sub.endsAt && (
                  <Link href="/beli/plus" className="btn mt-3 w-full border border-white/40 py-3 text-white hover:bg-white/10">
                    Lanjut dengan Plus setelah Pro AI
                  </Link>
                )}
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <Link href="/beli/plus" className="btn-gold">
                  Pilih Plus
                </Link>
                {contactHref && (
                  <a href={contactHref} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-white/80 underline-offset-2 hover:underline">
                    Tanya admin dulu
                  </a>
                )}
              </div>
            )}
          </div>
        </section>

        {ai && (
          <section id="pro-ai" data-tier="pro" className="relative flex scroll-mt-24 flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-brand-deep via-brand-deep to-brand p-6 text-white shadow-lift ring-2 ring-gold">
            <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-gold/30 blur-3xl" />
            <span className="absolute top-5 right-5 rounded-full bg-gold px-2.5 py-1 text-[11px] font-bold text-brand-deep">Paling lengkap</span>
            <p className="eyebrow flex items-center gap-1.5 text-gold">
              <Sparkles className="h-3.5 w-3.5" /> EClub Pro AI
            </p>
            {promo && <p className="mt-2 text-sm text-white/60 line-through">{rupiah(proM)} /bulan</p>}
            <p className={promo ? "text-3xl font-bold" : "mt-2 text-3xl font-bold"}>
              {rupiah(promo ? c.after(proM) : proM)}
              <span className="text-base font-medium text-white/60"> /bulan</span>
            </p>
            <p className="mt-1 text-sm text-white/70">atau {rupiah(promo ? c.after(proY) : proY)} per tahun{promo ? " dengan kupon" : ""}</p>
            <p className="mt-3 text-sm text-white/85">
              <b className="text-white">Semua fitur Plus sudah termasuk</b>, ditambah asisten AI yang kenal hidup Anda.
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-white/85">
              {PRO_PERKS.slice(0, 8).map((p) => (
                <li key={p.title} className="flex gap-1.5">
                  <span>{p.emoji}</span> {p.title}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-white/70">🔋 {proFairUse(settings)}</p>
            <div className="mt-auto pt-5">
              {isPro ? (
                <>
                  <p className="text-sm font-semibold text-gold">Paket Anda saat ini{until}</p>
                  {sub.endsAt && <Link href="/beli/pro" className="btn-gold mt-3 w-full py-3">Perpanjang Pro AI</Link>}
                  <Link href="/asisten" className="btn mt-2 w-full border border-white/40 py-3 text-white hover:bg-white/10">Buka Asisten</Link>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
                    {supportHref && (
                      <a href={supportHref} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-white/80 underline-offset-2 hover:underline">
                        Bantuan prioritas
                      </a>
                    )}
                    <Link href="/beli/kredit" className="text-sm font-medium text-white/80 underline-offset-2 hover:underline">Tambah Kredit AI</Link>
                  </div>
                </>
              ) : (
                <Link href="/beli/pro" className="btn-gold">
                  {isPlus ? "Naik ke Pro AI" : "Pilih Pro AI"}
                </Link>
              )}
            </div>
          </section>
        )}
      </div>

      {trial.state !== "eligible" && <div className="mt-4"><TrialCard trial={trial} coupon={c} showLocked /></div>}

      {ai && !isPro && (
        <Fold emoji="✨" title="Apa saja isi Pro AI?">
          <ProPitch settings={settings} current={account.plan} hidePrice />
        </Fold>
      )}

      <Fold emoji="📋" title="Bandingkan semua fitur">
      <section className="card overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-paper text-xs font-semibold tracking-wide text-muted uppercase">
            <tr>
              <th className="px-4 py-3 sm:px-5">Fitur</th>
              <th className="w-[68px] px-1 sm:px-3 py-3 text-center sm:w-32">Gratis</th>
              <th className="w-[68px] px-1 sm:px-3 py-3 text-center text-brand sm:w-32">Plus</th>
              {ai && <th className="w-[68px] px-1 sm:px-3 py-3 text-center text-brand-deep sm:w-32">Pro AI</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visibleFeatures(features, ai, quranOn(settings)).map((f) => (
              <tr key={f.key}>
                <td className="px-4 py-3.5 sm:px-5">
                  <p className="text-sm font-semibold text-heading">
                    {f.label}
                    {!f.enforced && <span className="ml-2 rounded-full bg-paper px-2 py-0.5 text-[10px] font-semibold text-muted">Segera</span>}
                  </p>
                  {f.description && <p className="text-xs text-muted">{f.description}</p>}
                </td>
                <td className="px-1 py-3.5 text-center sm:px-3">
                  <Cell f={f} limit={f.free_limit} />
                </td>
                <td className="px-1 py-3.5 text-center sm:px-3">
                  <Cell f={f} limit={f.plus_limit} />
                </td>
                {ai && (
                  <td className="bg-gold-soft/30 px-1 py-3.5 text-center sm:px-3">
                    <Cell f={f} limit={limitFor(f, "pro")} />
                  </td>
                )}
              </tr>
            ))}
            {waGroupsOn(settings).includes("member") && (
              <tr>
                <td className="px-4 py-3.5 sm:px-5">
                  <p className="text-sm font-semibold text-heading">Grup WhatsApp {WA_GROUP.member.name}</p>
                  <p className="text-xs text-muted">Grup khusus untuk bertanya dan saling menyemangati. Komunitas WhatsApp umum tetap terbuka untuk semua.</p>
                </td>
                <td className="px-1 py-3.5 text-center sm:px-3"><Minus className="mx-auto h-4 w-4 text-line" /></td>
                <td className="px-1 py-3.5 text-center sm:px-3"><Check className="mx-auto h-5 w-5 text-success" /></td>
                {ai && <td className="bg-gold-soft/30 px-1 py-3.5 text-center sm:px-3"><Check className="mx-auto h-5 w-5 text-success" /></td>}
              </tr>
            )}
          </tbody>
        </table>
      </section>
      </Fold>
    </>
  );
}
