import Link from "next/link";
import { BadgeCheck, Clock, XCircle } from "lucide-react";
import { PublicShell } from "@/components/public-shell";
import { verifyMemberQr } from "@/lib/member";
import { getMyShop } from "@/lib/shop-server";
import { TIER_LABEL, discFor, pctLabel } from "@/lib/shop";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cek Member EClub", robots: { index: false } };

export default async function CheckMember({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [v, mine] = await Promise.all([verifyMemberQr(decodeURIComponent(code)), getMyShop()]);
  const shop = mine.shop;
  return (
    <PublicShell>
      <div className="mx-auto max-w-md">
        {v.ok ? (
          <div className="card overflow-hidden text-center">
            <div className="bg-success px-6 py-5 text-white">
              <BadgeCheck className="mx-auto h-12 w-12" />
              <p className="mt-2 text-xl font-bold">Member EClub asli</p>
              <p className="text-sm text-white/80">Diperiksa {new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} WIB</p>
            </div>
            <div className="p-6">
              <p className="text-lg font-bold text-heading">{v.name}</p>
              <p className="font-mono text-lg font-bold tracking-wider text-brand">{v.no?.replace(/^(\d{2})([A-Z]{1,2})(\d+)$/, "$1 $2 $3")}</p>
              <p className="mt-2 inline-block rounded-full bg-gold-soft px-3 py-1 text-sm font-bold text-brand-deep">{TIER_LABEL[v.tier]}</p>
              {v.since && <p className="mt-2 text-xs text-muted">Member sejak {v.since}</p>}
              {shop ? (
                <div className="mt-5 rounded-2xl bg-paper p-4">
                  <p className="text-sm text-muted">Diskon member di {shop.name}</p>
                  <p className="text-4xl font-extrabold text-success">{pctLabel(discFor(shop, v.tier))}</p>
                  {discFor(shop, v.tier) === 0 && <p className="mt-1 text-xs text-muted">Belum ada diskon untuk tingkat ini. Atur di Bisnis Saya &gt; Toko.</p>}
                </div>
              ) : (
                <p className="mt-5 text-sm text-muted">Merchant EClub: masuk ke akun Anda untuk langsung melihat besar diskon member ini.</p>
              )}
            </div>
          </div>
        ) : (
          <div className="card p-8 text-center">
            {v.reason === "expired" ? <Clock className="mx-auto h-12 w-12 text-gold" /> : <XCircle className="mx-auto h-12 w-12 text-danger" />}
            <p className="mt-3 text-lg font-bold text-heading">{v.reason === "expired" ? "Kode sudah kedaluwarsa" : v.reason === "offline" ? "Belum bisa memeriksa" : "Kode tidak dikenal"}</p>
            <p className="mt-1 text-sm text-muted">{v.reason === "expired" ? "Minta pembeli membuka ulang Kartu Member di aplikasi EClub, lalu pindai lagi. Kode berganti tiap 60 detik." : "Pastikan yang dipindai adalah QR dari menu Kartu Member di aplikasi EClub."}</p>
          </div>
        )}
        <p className="mt-6 text-center text-sm text-muted">
          Belum jadi member? <Link href="/daftar" className="font-semibold text-brand">Daftar gratis</Link> dan dapat nomor member + harga khusus di merchant EClub.
        </p>
      </div>
    </PublicShell>
  );
}
