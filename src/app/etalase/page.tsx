import Link from "next/link";
import { Search, Sparkles, Store } from "lucide-react";
import { PublicShell } from "@/components/public-shell";
import { ProductTile, ShopCard } from "@/components/shop/shop-card";
import { listProducts, listShops } from "@/lib/shop-server";
import { SHOP_CATEGORIES } from "@/lib/shop";

export const dynamic = "force-dynamic";
export const metadata = { title: "Etalase Bisnis Member EClub", description: "Temukan usaha para member EClub dari seluruh Indonesia. Pesan langsung ke WhatsApp penjual, member EClub dapat harga khusus." };

export default async function EtalasePage({ searchParams }: { searchParams: Promise<{ q?: string; k?: string }> }) {
  const { q = "", k = "" } = await searchParams;
  const term = q.trim().slice(0, 40);
  const all = await listShops({ category: k || undefined, limit: 200 });
  const products = await listProducts(all.map((s) => s.id), { q: term || undefined, limit: 48 });
  const low = term.toLowerCase();
  const shops = term ? all.filter((s) => `${s.name} ${s.tagline ?? ""}`.toLowerCase().includes(low) || products.some((p) => p.shop_id === s.id)) : all;
  const shopOf = (id: string) => all.find((s) => s.id === id);
  const prodList = products;
  const byShop = (id: string) => products.filter((p) => p.shop_id === id);
  return (
    <PublicShell>
      <section className="relative overflow-hidden rounded-3xl bg-[radial-gradient(120%_140%_at_0%_0%,#a83430_0%,#8b2220_40%,#4d1110_100%)] px-6 py-10 text-white lg:px-10 lg:py-14">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-gold/20 blur-3xl" />
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-gold"><Store className="h-4 w-4" /> Etalase Bisnis Member EClub</p>
        <h1 className="mt-3 max-w-2xl text-3xl font-extrabold leading-tight lg:text-5xl">Dukung usaha sesama member, belanja lebih hemat</h1>
        <p className="mt-3 max-w-xl text-white/80">Usaha nyata dari para member EClub di seluruh Indonesia. Pesan langsung ke WhatsApp penjual. Member EClub otomatis dapat harga khusus.</p>
        <form className="mt-6 flex max-w-xl items-center gap-2 rounded-2xl bg-white p-1.5 shadow-lift">
          <Search className="ml-2 h-5 w-5 text-muted" />
          <input name="q" defaultValue={term} placeholder="Cari usaha atau produk…" className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-ink outline-none" />
          {k && <input type="hidden" name="k" value={k} />}
          <button className="btn-primary">Cari</button>
        </form>
      </section>

      <div className="no-scrollbar -mx-5 mt-6 flex gap-2 overflow-x-auto px-5">
        <Link href={term ? `/etalase?q=${encodeURIComponent(term)}` : "/etalase"} className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold ${!k ? "bg-heading text-white" : "border border-line bg-white text-muted"}`}>Semua</Link>
        {SHOP_CATEGORIES.map((c) => (
          <Link key={c.key} href={`/etalase?k=${c.key}${term ? `&q=${encodeURIComponent(term)}` : ""}`} className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold ${k === c.key ? "bg-heading text-white" : "border border-line bg-white text-muted hover:text-heading"}`}>{c.emoji} {c.label}</Link>
        ))}
      </div>

      <h2 className="mt-8 text-xl font-bold text-heading">Usaha member <span className="text-sm font-normal text-muted">({shops.length})</span></h2>
      {shops.length ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map((s) => <ShopCard key={s.id} shop={s} products={byShop(s.id)} />)}
        </div>
      ) : (
        <div className="card mt-4 p-8 text-center text-sm text-muted">{term || k ? "Belum ada usaha yang cocok. Coba kata lain." : "Etalase member segera ramai. Jadilah yang pertama!"}</div>
      )}

      {prodList.length > 0 && (
        <>
          <h2 className="mt-10 text-xl font-bold text-heading">Produk dari member</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {prodList.slice(0, 48).map((p) => <ProductTile key={p.id} p={p} shop={shopOf(p.shop_id)} />)}
          </div>
        </>
      )}

      <section className="mt-12 grid items-center gap-6 rounded-3xl border border-gold/40 bg-gold-soft/60 p-6 lg:grid-cols-[1fr_auto] lg:p-8">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-brand"><Sparkles className="h-4 w-4" /> Punya usaha?</p>
          <h3 className="mt-2 text-2xl font-bold text-heading">Pajang usaha Anda di sini</h3>
          <p className="mt-1 max-w-xl text-sm text-muted">Member EClub Plus & Pro AI mendapat etalase online sendiri: link toko, foto produk, pesanan langsung ke WhatsApp, dan tercatat otomatis di keuangan usaha.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/daftar?next=/bisnis" className="btn-primary">Daftar & buka etalase</Link>
          <Link href="/bisnis" className="btn-ghost">Saya sudah member</Link>
        </div>
      </section>
    </PublicShell>
  );
}
