import Link from "next/link";
import { ArrowRight, BadgePercent, MapPin, Package, Search, Sparkles, Store } from "lucide-react";
import { PublicShell } from "@/components/public-shell";
import { ProductTile, ShopCard } from "@/components/shop/shop-card";
import { getRatings, listPosts, listProducts, listShops } from "@/lib/shop-server";
import { POST_KIND, normProfile, openState, postDates } from "@/lib/shop-profile";
import { SHOP_CATEGORIES, maxDisc } from "@/lib/shop";

export const dynamic = "force-dynamic";
export const metadata = { title: "Etalase Bisnis Member EClub", description: "Katalog usaha dan produk para member EClub dari seluruh Indonesia. Pesan langsung ke WhatsApp penjual, member EClub dapat harga khusus." };

export default async function EtalasePage({ searchParams }: { searchParams: Promise<{ q?: string; k?: string; buka?: string }> }) {
  const { q = "", k = "", buka } = await searchParams;
  const openOnly = buka === "1";
  const term = q.trim().slice(0, 40);
  // Kategori dicek di sini supaya kategori tambahan (SQL 133) ikut; "Buka sekarang" mengikuti zona waktu tiap toko.
  const live = await listShops({ limit: 200 });
  // Hanya kategori yang ada tokonya, supaya daftarnya pendek dan tidak ada yang kosong.
  const used = new Set([k, ...live.flatMap((s) => [s.category, ...normProfile(s.profile).cats])]);
  const all = live.filter((s) => {
    const p = normProfile(s.profile);
    return (!k || s.category === k || p.cats.includes(k)) && (!openOnly || (!!p.hours && openState(p.hours, s.province).open === true));
  });
  const ids = all.map((s) => s.id);
  const [products, ratings, posts] = await Promise.all([listProducts(ids, { q: term || undefined, limit: 60 }), getRatings(ids), listPosts(ids)]);
  const low = term.toLowerCase();
  const shops = term ? all.filter((s) => `${s.name} ${s.tagline ?? ""}`.toLowerCase().includes(low) || products.some((p) => p.shop_id === s.id)) : all;
  const shopOf = (id: string) => all.find((s) => s.id === id);
  const byShop = (id: string) => products.filter((p) => p.shop_id === id);
  const promos = shops.filter((s) => maxDisc(s) > 0);
  const cities = new Set(shops.map((s) => s.regency).filter(Boolean)).size;
  const filtered = !!(term || k || openOnly);
  const href = (cat: string, open = openOnly) => {
    const u = new URLSearchParams({ ...(cat ? { k: cat } : {}), ...(term ? { q: term } : {}), ...(open ? { buka: "1" } : {}) }).toString();
    return `/etalase${u ? `?${u}` : ""}`;
  };

  return (
    <PublicShell>
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[28px] bg-[radial-gradient(120%_140%_at_0%_0%,#b0413c_0%,#8b2220_38%,#3d0d0c_100%)] px-6 py-10 text-white shadow-lift lg:px-12 lg:py-16">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="relative">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-gold ring-1 ring-white/15"><Store className="h-3.5 w-3.5" /> Etalase Bisnis Member EClub</p>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-4xl lg:text-[56px]">Belanja dari sesama member. <span className="text-gold">Lebih hemat, lebih bermakna.</span></h1>
          <p className="mt-4 max-w-xl text-[15px] text-white/80 lg:text-lg">Usaha nyata para member EClub dari seluruh Indonesia. Pesan langsung ke WhatsApp penjual, tanpa potongan. Member EClub otomatis dapat harga khusus.</p>
          <form className="mt-7 flex max-w-2xl items-center gap-2 rounded-2xl bg-white p-1.5 shadow-lift">
            <Search className="ml-3 h-5 w-5 shrink-0 text-muted" />
            <input name="q" defaultValue={term} placeholder="Cari usaha atau produk, mis. kue, hijab, desain…" className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] text-ink outline-none" />
            {k && <input type="hidden" name="k" value={k} />}
            {openOnly && <input type="hidden" name="buka" value="1" />}
            <button className="btn-primary px-5">Cari</button>
          </form>
          <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15"><Store className="h-3.5 w-3.5 text-gold" /> {all.length} usaha</span>
            <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15"><Package className="h-3.5 w-3.5 text-gold" /> {products.length}+ produk</span>
            {cities > 0 && <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15"><MapPin className="h-3.5 w-3.5 text-gold" /> {cities} kota</span>}
            {promos.length > 0 && <span className="flex items-center gap-1.5 rounded-full bg-success px-3 py-1.5"><BadgePercent className="h-3.5 w-3.5" /> {promos.length} usaha beri harga member</span>}
          </div>
        </div>
      </section>

      {/* Kategori */}
      <div className="sticky top-[61px] z-20 -mx-5 mt-6 border-b border-line/60 bg-paper/90 px-5 py-3 backdrop-blur-xl">
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          <Link href={href("")} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${!k ? "bg-heading text-white shadow-soft" : "border border-line bg-white text-muted hover:text-heading"}`}>✨ Semua</Link>
          <Link href={href(k, !openOnly)} aria-pressed={openOnly} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${openOnly ? "bg-success text-white shadow-soft" : "border border-line bg-white text-muted hover:text-heading"}`}>🟢 Buka sekarang</Link>
          {SHOP_CATEGORIES.filter((c) => used.has(c.key)).map((c) => (
            <Link key={c.key} href={href(c.key)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${k === c.key ? "bg-heading text-white shadow-soft" : "border border-line bg-white text-muted hover:text-heading"}`}>{c.emoji} {c.label}</Link>
          ))}
        </div>
      </div>

      {filtered && (
        <p className="mt-6 text-sm text-muted">
          {shops.length} usaha & {products.length} produk {term && <>untuk &ldquo;<b className="text-heading">{term}</b>&rdquo;</>} · <Link href="/etalase" className="font-semibold text-brand">Hapus filter</Link>
        </p>
      )}

      {/* Promo member */}
      {!filtered && promos.length > 0 && (
        <section className="mt-8">
          <div className="flex items-end justify-between">
            <div>
              <p className="eyebrow">Harga khusus member</p>
              <h2 className="mt-1 text-2xl font-bold text-heading">Promo dari sesama member</h2>
            </div>
          </div>
          <div className="no-scrollbar -mx-5 mt-4 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-3">
            {promos.slice(0, 12).map((s) => <ShopCard key={s.id} shop={s} products={byShop(s.id)} rating={ratings[s.id]} className="w-[270px] shrink-0 snap-start sm:w-[300px]" />)}
          </div>
        </section>
      )}

      {/* Kabar & promo dari toko (SQL 133) */}
      {!filtered && posts.length > 0 && (
        <section className="mt-10">
          <p className="eyebrow">Kabar terbaru</p>
          <h2 className="mt-1 text-2xl font-bold text-heading">Yang baru dari usaha member</h2>
          <div className="no-scrollbar -mx-5 mt-4 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-3">
            {posts.map((x) => (
              <Link key={x.id} href={`/toko/${shopOf(x.shop_id)?.slug ?? ""}`} className="card w-[270px] shrink-0 snap-start overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift">
                {x.photo && <img src={x.photo} alt="" loading="lazy" className="aspect-video w-full object-cover" />}
                <span className="block p-4">
                  <span className="block text-xs font-bold text-brand">{POST_KIND[x.kind].emoji} {POST_KIND[x.kind].label}{postDates(x) && <span className="font-normal text-muted"> · {postDates(x)}</span>}</span>
                  <span className="mt-1 block font-bold text-heading">{x.title}</span>
                  <span className="mt-1 block truncate text-sm text-muted">{shopOf(x.shop_id)?.name}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Semua usaha */}
      <section className="mt-10">
        <p className="eyebrow">{filtered ? "Hasil" : "Direktori"}</p>
        <h2 className="mt-1 text-2xl font-bold text-heading">Usaha member <span className="text-base font-normal text-muted">({shops.length})</span></h2>
        {shops.length ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shops.map((s) => <ShopCard key={s.id} shop={s} products={byShop(s.id)} rating={ratings[s.id]} />)}
          </div>
        ) : (
          <div className="card mt-5 flex flex-col items-center p-10 text-center">
            <Store className="h-12 w-12 text-gold" />
            <p className="mt-3 text-lg font-bold text-heading">{filtered ? "Belum ada yang cocok" : "Etalase member segera ramai"}</p>
            <p className="mt-1 max-w-sm text-sm text-muted">{filtered ? "Coba kata lain atau pilih kategori Semua." : "Jadilah usaha pertama yang tampil di sini dan dilihat member EClub dari seluruh Indonesia."}</p>
            {!filtered && <Link href="/daftar?next=/bisnis" className="btn-primary mt-5">Buka etalase saya</Link>}
          </div>
        )}
      </section>

      {/* Produk */}
      {products.length > 0 && (
        <section className="mt-12">
          <p className="eyebrow">Katalog</p>
          <h2 className="mt-1 text-2xl font-bold text-heading">{term ? "Produk yang cocok" : "Produk dari member"}</h2>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
            {products.map((p) => <ProductTile key={p.id} p={p} shop={shopOf(p.shop_id)} />)}
          </div>
        </section>
      )}

      {/* Ajakan merchant */}
      <section className="relative mt-14 overflow-hidden rounded-[28px] bg-heading p-7 text-white lg:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gold/20 blur-3xl" />
        <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_auto]">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-gold"><Sparkles className="h-4 w-4" /> Punya usaha?</p>
            <h3 className="mt-2 text-2xl font-bold lg:text-3xl">Pajang usaha Anda di sini, gratis untuk member Plus</h3>
            <p className="mt-2 max-w-xl text-sm text-white/75">Etalase online sendiri dalam 5 menit: link toko, foto produk, pesanan langsung ke WhatsApp, dan tercatat otomatis di keuangan usaha Anda.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/daftar?next=/bisnis" className="btn-gold px-6 py-3">Daftar & buka etalase <ArrowRight className="h-4 w-4" /></Link>
            <Link href="/bisnis" className="btn px-6 py-3 text-white ring-1 ring-white/30 hover:bg-white/10">Saya sudah member</Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
