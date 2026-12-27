import Link from "next/link";
import { Crown, Store, Tag } from "lucide-react";
import { MemberCard } from "@/components/member-card";
import { AvatarPicker } from "@/components/shop/avatar-picker";
import { PageHeader } from "@/components/ui";
import { getMemberCard, memberQr } from "@/lib/member";
import { listShops } from "@/lib/shop-server";
import { discFor, maxDisc, pctLabel } from "@/lib/shop";

export const metadata = { title: "Kartu Member" };

export default async function KartuPage() {
  const [card, qr, shops] = await Promise.all([getMemberCard(), memberQr(), listShops({ limit: 12 })]);
  const promos = shops.filter((s) => discFor(s, card.tier) > 0).slice(0, 6);
  return (
    <>
      <PageHeader eyebrow="EClub Membership" title="Kartu Member" desc="Nomor member Anda berlaku di seluruh merchant EClub. Belanja langsung: tunjukkan QR di kasir. Belanja online: masuk dulu ke akun, atau ketik username / nomor member Anda di kolom kode diskon." />
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          {card.ready ? (
            <>
              <MemberCard no={card.no} name={card.name} tier={card.tier} since={card.since} qr={qr} avatar={card.avatar} />
              <div className="mx-auto max-w-sm"><AvatarPicker has={!!card.avatar} /></div>
            </>
          ) : (
            <div className="card p-6 text-center text-sm text-muted">Kartu member aktif setelah SQL 056 dijalankan.</div>
          )}
          {card.ready && !card.regency && (
            <p className="mt-3 text-center text-xs text-muted">
              Kode daerah di nomor Anda masih &quot;ID&quot;. <Link href="/profile" className="font-semibold text-brand">Isi kota di Profil</Link> supaya kode plat daerah Anda tampil.
            </p>
          )}
        </div>
        <div className="space-y-4">
          <details className="card p-5">
            <summary className="cursor-pointer font-bold text-heading">Cara membaca nomor member</summary>
            <p className="mt-1 text-sm text-muted">Contoh <span className="font-mono font-semibold text-heading">26 AB 000001</span>:</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex gap-3"><span className="w-14 shrink-0 rounded-lg bg-paper py-1 text-center font-mono font-bold text-heading">26</span> Tahun bergabung (2026)</li>
              <li className="flex gap-3"><span className="w-14 shrink-0 rounded-lg bg-paper py-1 text-center font-mono font-bold text-heading">AB</span> Kode plat daerah Anda (AB = Yogyakarta)</li>
              <li className="flex gap-3"><span className="w-14 shrink-0 rounded-lg bg-paper py-1 text-center font-mono font-bold text-heading">000001</span> Urutan Anda bergabung di EClub se-Indonesia</li>
            </ul>
          </details>
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-bold text-heading"><Tag className="h-4 w-4 text-gold" /> Promo untuk Anda</h2>
            {promos.length ? (
              <ul className="mt-3 divide-y divide-line">
                {promos.map((s) => (
                  <li key={s.id}>
                    <Link href={`/toko/${s.slug}`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-brand">
                      <span className="truncate font-semibold">{s.name}</span>
                      <span className="shrink-0 rounded-full bg-success/10 px-2 py-0.5 text-xs font-bold text-success">Hemat {pctLabel(discFor(s, card.tier))}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">Belum ada promo merchant untuk tingkat Anda. Lihat semua usaha member di Etalase EClub.</p>
            )}
            {card.tier === "free" && shops.some((s) => maxDisc(s) > discFor(s, "free")) && (
              <Link href="/paket" className="btn-gold mt-4 w-full"><Crown className="h-4 w-4" /> Member Plus dapat diskon lebih besar</Link>
            )}
            <Link href="/etalase" className="btn-ghost mt-2 w-full"><Store className="h-4 w-4" /> Buka Etalase EClub</Link>
          </section>
        </div>
      </div>
    </>
  );
}
