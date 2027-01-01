import Link from "next/link";
import { ArrowRight, Gift } from "lucide-react";
import { ShareRef } from "@/components/share-ref";
import { getAffiliate } from "@/lib/affiliate";
import { compactRupiah } from "@/lib/format";
import { isLite } from "@/lib/lite";
import { myShare, refUrl } from "@/lib/share";

/** Ajak teman dan komisi, di Profil (dipindah dari Taman, Ridha 1 Jan 2027: Taman hanya untuk yang seru). */
export async function AffiliateCard() {
  const [share, lite] = await Promise.all([myShare(), isLite()]);
  if (!share.eligible || !share.code)
    return (
      <Link id="ajak-teman" href={lite ? "/fitur-plus" : "/affiliate"} className="flex scroll-mt-24 items-center gap-4 rounded-2xl border border-dashed border-gold/60 px-4 py-3 transition hover:bg-gold-soft/40">
        <Gift className="h-6 w-6 shrink-0 text-brand" />
        <span className="flex-1 text-sm">
          <b className="block text-heading">Dapat penghasilan dari EClub</b>
          <span className="text-muted">Komisi {share.rate}% untuk member Plus & Pro AI.</span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
      </Link>
    );
  const aff = await getAffiliate();
  return (
    <section id="ajak-teman" className="relative scroll-mt-24 overflow-hidden rounded-2xl border border-gold/50 bg-gradient-to-br from-gold-soft to-white p-5">
      <p className="flex items-center gap-2 font-bold text-heading">
        <Gift className="h-5 w-5 text-brand" /> Ajak teman, dapat komisi {share.rate}%
      </p>
      <p className="mt-1 text-sm text-ink">
        Kode Anda <b className="tracking-wider">{share.code}</b>, teman hemat {share.discount}%.
      </p>
      {aff && (
        <Link href="/affiliate" className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
          {(
            [
              ["Siap dicairkan", aff.available],
              ["Menunggu", aff.pending],
              ["Sudah cair", aff.paid],
            ] as const
          ).map(([l, v]) => (
            <span key={l} className="rounded-xl bg-white/80 px-2 py-2">
              <b className="block text-sm text-heading">{compactRupiah(v)}</b>
              <span className="text-muted">{l}</span>
            </span>
          ))}
        </Link>
      )}
      <div className="mt-3">
        <ShareRef url={refUrl("/", share.code)} text={`Aku pakai EClub buat menata mimpi, keuangan, dan belajar bisnis step by step. Coba gratis ya. Pakai kode *${share.code}* biar hemat ${share.discount}% kalau upgrade:`} compact />
      </div>
    </section>
  );
}
