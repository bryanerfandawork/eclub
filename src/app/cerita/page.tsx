import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRight, Crown } from "lucide-react";
import { Logo } from "@/components/logo";
import { CeritaClient, type Offer } from "@/components/landing/cerita-client";
import { aiConfigured } from "@/lib/ai";
import { couponInfo, DEFAULT_FEATURES, getFeatures, getSettings, quranOn } from "@/lib/plans";
import { PARKIR_MOTOR, perDayPrice } from "@/lib/all-in-one";
import { FITUR_SECTIONS, type FItem, type FTier } from "@/lib/fitur-lengkap";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cerita Rina: dari capek tanpa arah sampai mimpi tercapai · EClub",
  description: "Ikuti perjalanan Rina, ibu dua anak penjual keripik, memakai EClub dari hari pertama sampai umroh bersama Ibu. Semua fitur EClub dan jawaban atas keraguan yang biasa muncul ada di sini.",
  alternates: { canonical: "/cerita" },
  openGraph: { title: "Cerita Rina bersama EClub", description: "Dari capek tanpa arah sampai mimpi tercapai. Mungkin ini cerita Anda juga.", url: "/cerita" },
};

/**
 * Halaman cerita perjalanan pengguna (21 Des 2026, Ridha): tokoh fiktif dari masalah → "ini aku banget" → daftar → sukses → terus tumbuh.
 * Pembaca bisa mengisi nama/usaha/produk-jasa (components/landing/cerita-client.tsx). Kartu penawaran memakai kode teman dari
 * link affiliate (?ref=) atau kode umum, diskon dari Admin > Paket. Isi di lib/cerita-pengguna.ts; semua fitur lib/fitur-lengkap.ts
 * harus disebut di salah satu bab, sisanya tampil di akhir.
 */

export default async function CeritaPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const [features, settings, sp, jar] = await Promise.all([getFeatures(), getSettings(), searchParams, cookies()]);
  const ai = aiConfigured();
  const freeLimit = (key: string) => (features.find((f) => f.key === key) ?? DEFAULT_FEATURES.find((f) => f.key === key))?.free_limit ?? null;
  // Label paket sama dengan /fitur: mengikuti Admin > Paket.
  const tierOf = (it: FItem): FTier => (it.feature ? (freeLimit(it.feature) === 0 ? "Plus" : it.tier === "Plus" ? "Gratis + Plus" : it.tier) : it.tier);
  const teamY = String(Number(settings.team_max_yearly) || 15);
  const all: Record<string, FItem> = {};
  for (const s of FITUR_SECTIONS) for (const it of s.items) if ((ai || !it.ai) && (quranOn(settings) || !it.quran)) all[it.t] = { ...it, tier: tierOf(it), d: it.d.replace("{teamY}", teamY) };

  // Penawaran: kode teman dari link affiliate (?ref= / cookie eclub_ref), bila tidak ada pakai kode umum. Diskon dari Admin > Paket.
  const coupon = couponInfo(settings);
  const refRaw = (sp.ref ?? jar.get("eclub_ref")?.value ?? "").toUpperCase();
  const ref = /^[A-Z0-9]{3,16}$/.test(refRaw) ? refRaw : "";
  const plusList = Number(settings.plus_price_yearly) || 0;
  const proList = Number(settings.pro_price_monthly) || 0;
  const plusAfter = coupon.after(plusList);
  const perDay = perDayPrice(plusAfter);
  const offer: Offer = { code: ref || coupon.code, fromFriend: !!ref, pct: coupon.pct, plusList, plusAfter, perDay, proList, proAfter: coupon.after(proList), parkir: perDay > 0 && perDay < PARKIR_MOTOR };

  return (
    <div className="min-h-dvh overflow-x-hidden bg-paper pb-20 lg:pb-0">
      <header className="sticky top-0 z-30 border-b border-line/60 bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 lg:px-10">
          <Link href="/" aria-label="Beranda EClub">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/fitur" className="btn hidden text-heading hover:bg-white sm:inline-flex">Semua fitur</Link>
            <Link href="/masuk" className="btn text-heading hover:bg-white">Masuk</Link>
            <Link href="/daftar" className="btn-primary">Daftar gratis</Link>
          </div>
        </div>
      </header>

      <CeritaClient features={all} ai={ai} offer={offer} />

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted sm:flex-row lg:px-10">
          <Logo />
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link href="/" className="hover:text-brand">Beranda</Link>
            <Link href="/fitur" className="hover:text-brand">Semua fitur</Link>
            <Link href="/etalase" className="hover:text-brand">Etalase Member</Link>
            <Link href="/kelas" className="hover:text-brand">Kelas</Link>
            <Link href="/kontak" className="hover:text-brand">Kontak</Link>
          </div>
          <p>© {new Date().getFullYear()} EClub Indonesia</p>
        </div>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 p-3 backdrop-blur lg:hidden">
        <div className="flex gap-2">
          <Link href="/daftar" className="btn-primary flex-1 py-3.5 text-[15px]">
            Coba gratis <ArrowRight className="h-4 w-4" />
          </Link>
          {offer.pct > 0 && (
            <Link href="/daftar?next=/beli/plus" className="btn-gold px-4 py-3.5 text-[15px]">
              <Crown className="h-4 w-4" /> Hemat {offer.pct}%
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
