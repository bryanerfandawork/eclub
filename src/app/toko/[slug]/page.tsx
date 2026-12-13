import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AtSign as Instagram, Clock, Globe, MapPin, MessageCircle, Store } from "lucide-react";
import { getShopBySlug } from "@/lib/shop-server";
import { getAccount } from "@/lib/plans";
import { getMe } from "@/lib/me";
import { regencyName } from "@/lib/regions";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";
import { categoryInfo, discFor, maxDisc, pctLabel, themeOf } from "@/lib/shop";
import { SITE } from "@/lib/share";
import { ShopFront } from "./shop-front";
import { safeHref } from "@/lib/safe-path";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getShopBySlug(slug);
  if (!data) return { title: "Etalase tidak ditemukan" };
  const { shop, products } = data;
  const img = shop.cover_url || shop.logo_url || products.find((p) => p.photos[0])?.photos[0];
  const desc = shop.tagline || shop.about?.slice(0, 150) || `Lihat produk ${shop.name} dan pesan langsung lewat WhatsApp.`;
  return { title: `${shop.name} · Etalase EClub`, description: desc, openGraph: { title: shop.name, description: desc, images: img ? [img] : undefined, url: `${SITE}/toko/${shop.slug}` } };
}

export default async function TokoPublic({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getShopBySlug(slug);
  if (!data) notFound();
  const [me, account] = await Promise.all([getMe(), getAccount()]);
  const { shop, products } = data;
  const isOwner = me.user?.id === shop.owner_id;
  if (!isDemoMode && !isOwner) {
    const supabase = await createClient();
    await supabase.rpc("shop_view", { p_shop: shop.id });
  }
  const tier = me.user && !isOwner ? account.tier : null;
  const myDisc = discFor(shop, tier);
  const best = maxDisc(shop);
  const t = themeOf(shop.theme);
  const city = regencyName(shop.regency);
  const cat = categoryInfo(shop.category);
  const L = shop.links ?? {};
  return (
    <div className="min-h-dvh bg-paper pb-28">
      <header className="relative overflow-hidden text-white" style={{ background: `radial-gradient(130% 140% at 0% 0%, ${t.a} 0%, ${t.b} 100%)` }}>
        {shop.cover_url && <img src={shop.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />}
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 to-black/40" />
        <div className="relative mx-auto max-w-5xl px-5 pb-8 pt-5">
          <div className="flex items-center justify-between text-xs">
            <Link href="/etalase" className="rounded-full bg-white/15 px-3 py-1.5 font-semibold backdrop-blur hover:bg-white/25">← Etalase EClub</Link>
            {isOwner && <Link href="/bisnis/toko" className="rounded-full bg-white px-3 py-1.5 font-bold text-heading">Atur toko</Link>}
          </div>
          <div className="mt-8 flex items-end gap-4">
            <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-3xl bg-white shadow-lift ring-4 ring-white/30 lg:h-24 lg:w-24">
              {shop.logo_url ? <img src={shop.logo_url} alt={shop.name} className="h-full w-full object-cover" /> : <Store className="h-9 w-9" style={{ color: t.a }} />}
            </div>
            <div className="min-w-0 pb-1">
              <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: t.accent }}>{cat.emoji} {cat.label}</p>
              <h1 className="text-2xl font-extrabold leading-tight lg:text-4xl">{shop.name}</h1>
              {shop.tagline && <p className="mt-1 text-sm text-white/85 lg:text-base">{shop.tagline}</p>}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
            {city && <span className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 backdrop-blur"><MapPin className="h-3.5 w-3.5" />{city.replace(/^Kab\. |^Kota (Administrasi )?/, "")}</span>}
            {shop.hours && <span className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 backdrop-blur"><Clock className="h-3.5 w-3.5" />{shop.hours}</span>}
            <span className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 backdrop-blur">✓ Member EClub</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5">
        {best > 0 && (
          <div className="relative -mt-4 rounded-2xl border border-gold/40 bg-white p-4 shadow-soft">
            {tier ? (
              myDisc > 0 ? (
                <p className="text-sm"><span className="font-extrabold text-success">Harga member Anda: hemat {pctLabel(myDisc)}</span> <span className="text-muted">· sudah terpasang otomatis di semua produk.</span></p>
              ) : (
                <p className="text-sm text-muted">Toko ini memberi diskon hingga <b className="text-heading">{pctLabel(best)}</b> untuk member Plus & Pro AI. <Link href="/paket" className="font-semibold text-brand">Lihat paket</Link></p>
              )
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm"><b className="text-heading">Member EClub hemat hingga {pctLabel(best)}</b><span className="text-muted"> · Gratis {pctLabel(shop.disc_free)}, Plus {pctLabel(shop.disc_plus)}, Pro AI {pctLabel(shop.disc_pro)}</span></p>
                <div className="flex gap-2">
                  <Link href={`/masuk?next=/toko/${shop.slug}`} className="btn-ghost py-2">Masuk</Link>
                  <Link href={`/daftar?next=/toko/${shop.slug}`} className="btn-gold py-2">Daftar gratis</Link>
                </div>
              </div>
            )}
          </div>
        )}

        <ShopFront
          shop={{ id: shop.id, slug: shop.slug, name: shop.name, whatsapp: shop.whatsapp, accent: t.a, published: shop.published }}
          products={products.filter((p) => p.available)}
          disc={myDisc}
          tier={tier}
          buyer={{ name: me.row?.full_name ?? "", wa: me.row?.whatsapp ?? "" }}
          isOwner={isOwner}
        />

        {(shop.about || shop.address || shop.maps_url || Object.values(L).some(Boolean)) && (
          <section className="card mt-8 grid gap-6 p-5 lg:grid-cols-2 lg:p-7">
            {shop.about && (
              <div>
                <h2 className="font-bold text-heading">Tentang {shop.name}</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink">{shop.about}</p>
              </div>
            )}
            <div className="space-y-3 text-sm">
              {shop.address && <p className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{shop.address}</p>}
              <div className="flex flex-wrap gap-2">
                {safeHref(shop.maps_url) && <a href={safeHref(shop.maps_url)!} target="_blank" rel="noopener noreferrer" className="btn-ghost py-2"><MapPin className="h-4 w-4" /> Buka Maps</a>}
                {shop.whatsapp && <a href={`https://wa.me/${shop.whatsapp}`} target="_blank" rel="noopener noreferrer" className="btn-ghost py-2"><MessageCircle className="h-4 w-4 text-success" /> Chat penjual</a>}
                {L.instagram && <a href={`https://instagram.com/${L.instagram}`} target="_blank" rel="noopener noreferrer" className="btn-ghost py-2"><Instagram className="h-4 w-4" /> Instagram</a>}
                {L.tiktok && <a href={`https://tiktok.com/@${L.tiktok}`} target="_blank" rel="noopener noreferrer" className="btn-ghost py-2">TikTok</a>}
                {safeHref(L.shopee) && <a href={safeHref(L.shopee)!} target="_blank" rel="noopener noreferrer" className="btn-ghost py-2">Shopee</a>}
                {safeHref(L.tokopedia) && <a href={safeHref(L.tokopedia)!} target="_blank" rel="noopener noreferrer" className="btn-ghost py-2">Tokopedia</a>}
                {safeHref(L.website) && <a href={safeHref(L.website)!} target="_blank" rel="noopener noreferrer" className="btn-ghost py-2"><Globe className="h-4 w-4" /> Website</a>}
              </div>
            </div>
          </section>
        )}

        <footer className="mt-10 text-center text-xs text-muted">
          <p>Etalase ini dibuat di <Link href="/" className="font-bold text-brand">EClub</Link>, Personal Growth Companion.</p>
          <p className="mt-1"><Link href="/daftar" className="font-semibold text-brand">Punya usaha? Buat etalase sendiri →</Link></p>
        </footer>
      </main>
    </div>
  );
}
