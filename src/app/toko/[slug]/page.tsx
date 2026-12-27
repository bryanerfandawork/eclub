import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AtSign as Instagram, CalendarDays, Clock, Globe, MapPin, MessageCircle, Phone, Store, Star } from "lucide-react";
import { getRatings, getShopBySlug, getShopPosts, getShopReviews } from "@/lib/shop-server";
import { getAccount, isAdmin } from "@/lib/plans";
import { getMe } from "@/lib/me";
import { regencyName } from "@/lib/regions";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";
import { categoryInfo, discFor, maxDisc, pctLabel, themeOf, withOrderMax } from "@/lib/shop";
import { SITE } from "@/lib/share";
import { orderTasksReady } from "@/lib/order-task-server";
import { ShopFront } from "./shop-front";
import { safeHref } from "@/lib/safe-path";
import { hideReview } from "@/app/actions/shop-profile";
import { Stars } from "@/components/shop/stars";
import { todayJakarta } from "@/lib/format";
import { googleLink, DAYS, DAY_KEYS, MORE_KINDS, PHOTO_KINDS, POST_KIND, addDays, areaText, attrLabel, dayKey, liveMode, localNow, normProfile, openState, openedText, postDates, postLive, rangesOn, rangesText, shopJsonLd, shopZone, spanText, stars1, weekLines } from "@/lib/shop-profile";
import { PhotoStrip, ReviewForm, ShareButton, TrackLink } from "./shop-extras";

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

export default async function TokoPublic({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ulasan?: string }> }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const data = await getShopBySlug(slug);
  if (!data) notFound();
  const { shop, products } = data;
  const [me, account, allPosts, reviews, ratings, itemNote] = await Promise.all([getMe(), getAccount(), getShopPosts(shop.id, 30), getShopReviews(shop.id, 30), getRatings([shop.id]), orderTasksReady()]);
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
  // Profil lengkap (SQL 133)
  const p = normProfile(shop.profile);
  const zone = shopZone(shop.province);
  const { date } = localNow(zone.tz);
  const h = p.hours;
  const st = h ? openState(h, shop.province) : null;
  const mode = h ? liveMode(h, date) : null;
  const specials = h && mode === "week" ? h.special.filter((x) => x.to >= date && x.from <= addDays(date, 30)) : [];
  const posts = allPosts.filter((x) => postLive(x, todayJakarta())).slice(0, 6);
  const rating = ratings[shop.id] ?? null;
  const staff = isAdmin(account.role);
  const shownReviews = staff ? reviews : reviews.filter((r) => !r.hidden);
  const url = `${SITE}/toko/${shop.slug}`;
  const gMaps = googleLink(shop.maps_url);
  const maps = safeHref(shop.maps_url) ?? (shop.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([shop.name, shop.address, city].filter(Boolean).join(", "))}` : null);
  const phone = p.phone || null;
  const cats = p.cats.filter((c) => c !== shop.category).map(categoryInfo);
  const social = "btn-ghost py-2";
  const act = "flex flex-1 flex-col items-center gap-1 rounded-2xl border border-line bg-white px-2 py-3 text-xs font-bold text-heading transition hover:border-brand/40";
  const jsonLd = JSON.stringify(shopJsonLd(shop, p, url, rating)).replace(/</g, "\\u003c");
  const linkList: [string, string | null, React.ReactNode][] = [
    ["Instagram", L.instagram ? `https://instagram.com/${encodeURIComponent(L.instagram)}` : null, <Instagram key="i" className="h-4 w-4" />],
    ["TikTok", L.tiktok ? `https://tiktok.com/@${encodeURIComponent(L.tiktok)}` : null, null],
    ["Facebook", safeHref(L.facebook), null],
    ["YouTube", safeHref(L.youtube), null],
    ["X", L.x ? `https://x.com/${encodeURIComponent(L.x)}` : null, null],
    ["Shopee", safeHref(L.shopee), null],
    ["Tokopedia", safeHref(L.tokopedia), null],
    ["Website", safeHref(L.website), <Globe key="w" className="h-4 w-4" />],
  ];
  const links = linkList.filter((x): x is [string, string, React.ReactNode] => !!x[1]);
  return (
    <div className="min-h-dvh bg-paper pb-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <header className="mx-auto max-w-5xl lg:px-5 lg:pt-5">
        {/* Sampul tampil utuh sesuai potongan yang diatur pemilik (5:2). */}
        <div className={`relative overflow-hidden lg:rounded-3xl ${shop.cover_url ? "aspect-[5/2]" : "h-28 lg:h-40"}`} style={{ background: `radial-gradient(130% 140% at 0% 0%, ${t.a} 0%, ${t.b} 100%)` }}>
          {shop.cover_url && <img src={shop.cover_url} alt="" className="h-full w-full object-cover" />}
          <div className="absolute inset-x-3 top-3 flex items-center justify-between text-xs lg:inset-x-5 lg:top-5">
            <Link href="/etalase" className="rounded-full bg-black/45 px-3 py-1.5 font-semibold text-white backdrop-blur hover:bg-black/60">← Etalase EClub</Link>
            {isOwner && <Link href="/bisnis/toko" className="rounded-full bg-white px-3 py-1.5 font-bold text-heading shadow">Atur toko</Link>}
          </div>
        </div>
        <div className="px-5 lg:px-0">
          <div className="relative -mt-10 grid h-20 w-20 place-items-center overflow-hidden rounded-3xl bg-white shadow-lift ring-4 ring-paper lg:-mt-14 lg:ml-6 lg:h-28 lg:w-28">
            {shop.logo_url ? <img src={shop.logo_url} alt={shop.name} className="h-full w-full object-cover" /> : <Store className="h-9 w-9" style={{ color: t.a }} />}
          </div>
          <h1 className="mt-3 text-2xl font-extrabold leading-tight text-heading lg:text-4xl">{shop.name}</h1>
          {shop.tagline && <p className="mt-1 text-[15px] text-muted lg:text-lg">{shop.tagline}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {rating && <a href="#ulasan" className="flex items-center gap-1 font-bold text-heading">{stars1(rating.avg)} <Stars n={rating.avg} /> <span className="font-normal text-muted">({rating.n})</span></a>}
            {st && <a href="#info" className={`font-bold ${st.open === false ? "text-danger" : "text-success"}`}>{st.label}{st.open !== null && mode === "week" ? ` ${zone.label}` : ""}</a>}
            {!h && shop.hours && <span className="flex items-center gap-1 text-muted"><Clock className="h-4 w-4" />{shop.hours}</span>}
            {city && <span className="flex items-center gap-1 text-muted"><MapPin className="h-4 w-4" />{city.replace(/^Kab\. |^Kota (Administrasi )?/, "")}</span>}
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
            {[cat, ...cats].map((c) => <span key={c.key} className="rounded-full border border-line bg-white px-3 py-1">{c.emoji} {c.label}</span>)}
            <span className="rounded-full bg-gold-soft px-3 py-1 text-brand-deep">✓ Member EClub</span>
          </div>
          <div className="mt-4 flex max-w-xl gap-2">
            {shop.whatsapp && <TrackLink shop={shop.id} kind="wa" href={`https://wa.me/${shop.whatsapp}`} className={act}><MessageCircle className="h-5 w-5 text-success" /> Chat</TrackLink>}
            {maps && <TrackLink shop={shop.id} kind="maps" href={maps} className={act}><MapPin className="h-5 w-5 text-brand" /> Rute</TrackLink>}
            {phone && <TrackLink shop={shop.id} kind="phone" href={`tel:${phone}`} className={act}><Phone className="h-5 w-5 text-brand" /> Telepon</TrackLink>}
            <ShareButton shop={shop.id} name={shop.name} url={url} className={act} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5">
        {best > 0 && (
          <div className="mt-5 rounded-2xl border border-gold/40 bg-white p-4 shadow-soft">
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

        {posts.length > 0 && (
          <section className="mt-6">
            <h2 className="text-lg font-bold text-heading">Kabar & promo</h2>
            <div className="no-scrollbar -mx-5 mt-3 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-1">
              {posts.map((x) => (
                <article key={x.id} className="card w-72 shrink-0 snap-start overflow-hidden">
                  {x.photo && <img src={x.photo} alt="" loading="lazy" className="aspect-video w-full object-cover" />}
                  <div className="p-4">
                    <p className="text-xs font-bold text-brand">{POST_KIND[x.kind].emoji} {POST_KIND[x.kind].label}{postDates(x) && <span className="font-normal text-muted"> · {postDates(x)}</span>}</p>
                    <h3 className="mt-1 font-bold text-heading">{x.title}</h3>
                    {x.body && <p className="mt-1 max-h-40 overflow-y-auto whitespace-pre-line text-sm text-ink">{x.body}</p>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        <ShopFront
          shop={{ id: shop.id, slug: shop.slug, name: shop.name, whatsapp: shop.whatsapp, accent: t.a, published: shop.published }}
          products={products.filter((p) => p.available).map((p) => withOrderMax(p, shop.sell_empty))}
          disc={myDisc}
          tier={tier}
          buyer={{ name: me.row?.full_name ?? "", wa: me.row?.whatsapp ?? "" }}
          isOwner={isOwner}
          itemNote={itemNote}
          closed={st?.open === false ? (st.next ? `Toko sedang tutup, buka ${st.next}.` : "Toko sedang tutup sementara.") : null}
        />

        {p.gallery.length > 0 && (
          <section className="mt-8">
            <h2 className="text-lg font-bold text-heading">Foto toko <span className="text-sm font-normal text-muted">({p.gallery.length})</span></h2>
            <PhotoStrip photos={p.gallery.map((g) => ({ u: g.u, label: PHOTO_KINDS[g.k] }))} />
          </section>
        )}

        {(shop.about || h || maps || p.attrs.length > 0 || p.area.length > 0 || p.opened || links.length > 0) && (
          <section id="info" className="card mt-8 grid scroll-mt-5 gap-6 p-5 lg:grid-cols-2 lg:p-7">
            <div className="space-y-6">
              {shop.about && (
                <div>
                  <h2 className="font-bold text-heading">Tentang {shop.name}</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink">{shop.about}</p>
                </div>
              )}
              {p.attrs.length > 0 && (
                <div>
                  <h2 className="font-bold text-heading">Fasilitas & pembayaran</h2>
                  <ul className="mt-2 flex flex-wrap gap-2 text-sm">{p.attrs.map((x) => <li key={x} className="rounded-full bg-paper px-3 py-1">{attrLabel(x)}</li>)}</ul>
                </div>
              )}
            </div>
            <div className="space-y-5 text-sm">
              {h && (
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-heading"><Clock className="h-4 w-4 text-brand" /> Jam buka {mode === "week" && <span className="text-xs font-normal text-muted">{zone.label}</span>}</h2>
                  <p className={`mt-1 font-bold ${st?.open === false ? "text-danger" : "text-success"}`}>{mode === "appointment" ? "Dengan janji dulu. Hubungi penjual lewat WhatsApp." : st?.label}</p>
                  {mode === "week" && (
                    <table className="mt-2 w-full">
                      <tbody>
                        {DAY_KEYS.map((k, i) => (
                          <tr key={k} className={dayKey(date) === k ? "font-bold text-heading" : "text-ink"}><th scope="row" className="py-1 pr-4 text-left font-[inherit]">{DAYS[i]}</th><td className="py-1 text-right">{dayKey(date) === k ? rangesText(rangesOn(h, date)) : rangesText(h.week[k])}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {specials.length > 0 && (
                    <div className="mt-3 rounded-xl bg-gold-soft/60 p-3">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-brand-deep"><CalendarDays className="h-3.5 w-3.5" /> Tanggal khusus</p>
                      {specials.map((x) => <p key={x.from + x.to} className="mt-1 flex justify-between gap-3"><span>{spanText(x)}{x.note && <span className="text-muted"> · {x.note}</span>}</span><b className="shrink-0 text-heading">{rangesText(x.ranges)}</b></p>)}
                    </div>
                  )}
                  {mode === "week" && h.more.map((x) => (
                    <div key={x.kind} className="mt-3">
                      <p className="font-bold text-heading">{MORE_KINDS[x.kind]}</p>
                      {weekLines(x.week).filter(([, v]) => v !== "Tutup").map(([d, v]) => <p key={d} className="flex justify-between gap-3"><span>{d}</span><span>{v}</span></p>)}
                    </div>
                  ))}
                </div>
              )}
              {shop.address && <p className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{shop.address}</p>}
              {p.area.length > 0 && <p><b className="text-heading">Melayani:</b> {areaText(p.area)}</p>}
              {p.opened && <p><b className="text-heading">Buka sejak:</b> {openedText(p.opened)}</p>}
              <div className="flex flex-wrap gap-2">
                {maps && <TrackLink shop={shop.id} kind="maps" href={maps} className={social}><MapPin className="h-4 w-4" /> Buka Maps</TrackLink>}
                {links.map(([l, href, icon]) => <TrackLink key={l} shop={shop.id} kind="link" href={href} className={social}>{icon} {l}</TrackLink>)}
              </div>
            </div>
          </section>
        )}

        {p.faqs.length > 0 && (
          <section className="card mt-6 p-5 lg:p-7">
            <h2 className="font-bold text-heading">Tanya jawab</h2>
            <div className="mt-2 divide-y divide-line">
              {p.faqs.map((f) => <details key={f.q} className="py-3"><summary className="cursor-pointer text-sm font-semibold text-heading">{f.q}</summary><p className="mt-1.5 whitespace-pre-line text-sm text-ink">{f.a}</p></details>)}
            </div>
          </section>
        )}

        {shop.profile !== undefined && (
          <section id="ulasan" className="card mt-6 scroll-mt-5 p-5 lg:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold text-heading">Ulasan pembeli</h2>
              {rating && <p className="flex items-center gap-2 text-sm"><b className="text-xl text-heading">{stars1(rating.avg)}</b><Stars n={rating.avg} /><span className="text-muted">({rating.n})</span></p>}
            </div>
            <p className="mt-0.5 text-xs text-muted">Hanya bisa ditulis dengan kode pesanan yang sudah selesai.</p>
            {!isOwner && shop.published && <ReviewForm shop={shop.id} slug={shop.slug} code={/^[a-z0-9]{4,12}$/i.test(sp.ulasan ?? "") ? sp.ulasan!.toUpperCase() : ""} name={(me.row?.full_name ?? "").split(" ")[0]} />}
            {gMaps && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                <TrackLink shop={shop.id} kind="maps" href={gMaps} className={social}><Star className="h-4 w-4 text-gold" /> Lihat & tulis ulasan di Google</TrackLink>
              </div>
            )}
            {shownReviews.length === 0 ? (
              <p className="mt-4 text-sm text-muted">Belum ada ulasan. Sudah pernah belanja di sini? Jadilah yang pertama.</p>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {shownReviews.map((r) => (
                  <li key={r.id} className={`py-4 ${r.hidden ? "opacity-50" : ""}`}>
                    <p className="flex flex-wrap items-center gap-2 text-sm"><b className="text-heading">{r.name}</b><Stars n={r.rating} /><span className="text-xs text-muted">{new Date(r.created_at).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium" })}</span></p>
                    {r.body && <p className="mt-1 whitespace-pre-line text-sm text-ink">{r.body}</p>}
                    {r.reply && <p className="mt-2 whitespace-pre-line rounded-xl bg-paper p-3 text-sm"><b className="text-heading">Balasan {shop.name}:</b> {r.reply}</p>}
                    {staff && (
                      <form action={hideReview} className="mt-2 flex items-center gap-2 text-xs"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="slug" value={shop.slug} /><input type="hidden" name="on" value={r.hidden ? "0" : "1"} /><button className="font-semibold text-danger">Admin: {r.hidden ? "tampilkan lagi" : "sembunyikan"}</button>{r.reported_at && <span className="text-muted">🚩 dilaporkan pemilik</span>}</form>
                    )}
                  </li>
                ))}
              </ul>
            )}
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
