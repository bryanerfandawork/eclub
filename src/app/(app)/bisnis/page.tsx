import Link from "next/link";
import { AlertTriangle, ArrowRight, BarChart3, Boxes, Check, Crown, Eye, Gem, Package, Plus, Receipt, ScanLine, Share2, Store, TrendingUp, Users } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { CopyButton } from "@/components/agenda/copy-button";
import { BizPitch } from "@/components/shop/biz-pitch";
import { getAccount, isAdmin } from "@/lib/plans";
import { getMe } from "@/lib/me";
import { getDreams } from "@/lib/data";
import { getMyOrders, getMyShop, monthSales } from "@/lib/shop-server";
import { shopOptions } from "@/lib/shop-options";
import { SITE } from "@/lib/share";
import { rupiah, todayJakarta } from "@/lib/format";
import { STATUS, lowStock, themeOf } from "@/lib/shop";
import { togglePublish } from "@/app/actions/shop";
import { ShopForm } from "./toko/shop-form";

export const metadata = { title: "Bisnisku" };

export default async function BisnisPage() {
  const [{ ready, shop, products }, account, me] = await Promise.all([getMyShop(), getAccount(), getMe()]);
  if (!ready) return <div className="card p-6 text-sm text-muted">Bisnisku aktif setelah SQL 056 dijalankan.</div>;
  const seller = account.plan === "plus" || isAdmin(account.role);

  if (!shop) {
    if (!seller)
      return (
        <>
          <PageHeader eyebrow="Bisnisku" title="Usaha Anda, rapi dalam satu tempat" />
          <BizPitch />
          <p className="mt-4 text-center text-sm text-muted">
            Ingin lihat contohnya? <Link href="/etalase" className="font-semibold text-brand">Buka Etalase Bisnis Member EClub</Link>
          </p>
        </>
      );
    const opts = await shopOptions();
    return (
      <>
        <div className="mb-6 overflow-hidden rounded-3xl bg-[radial-gradient(120%_140%_at_0%_0%,#a83430_0%,#8b2220_40%,#4d1110_100%)] p-6 text-white lg:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Bisnisku</p>
          <h1 className="mt-2 text-2xl font-bold lg:text-3xl">Mulai Bisnisku dalam 5 menit</h1>
          <p className="mt-2 max-w-xl text-sm text-white/80">Isi nama usaha & WhatsApp lalu simpan. Setelah itu tambahkan produk, dan Anda bisa langsung jualan lewat Kasir di HP. Etalase online bisa ditayangkan kapan saja.</p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
            {["Kasir + scan Kartu Member", "Stok & laporan laba", "Etalase online ke WhatsApp", "Otomatis masuk Keuangan"].map((t) => (
              <span key={t} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1"><Check className="h-3 w-3 text-gold" />{t}</span>
            ))}
          </div>
        </div>
        <ShopForm shop={null} {...opts} defaults={{ name: me.row?.full_name ?? "", whatsapp: me.row?.whatsapp ?? "", province: me.row?.regency?.split(".")[0] ?? "", regency: me.row?.regency ?? "" }} />
      </>
    );
  }

  const [orders, dreams] = await Promise.all([getMyOrders(200), getDreams()]);
  const month = todayJakarta().slice(0, 7);
  const sales = monthSales(orders, month);
  const fresh = orders.filter((o) => o.status === "new");
  const active = orders.filter((o) => ["new", "process", "sent"].includes(o.status));
  const dream = shop.dream_id ? dreams.find((d) => d.id === shop.dream_id) : null;
  const link = `${SITE}/toko/${shop.slug}`;
  const t = themeOf(shop.theme);
  const shareText = `Halo! Sekarang ${shop.name} punya etalase online 🛍️ Lihat produk & pesan langsung di sini: ${link}`;
  const steps = [
    { done: !!shop.logo_url, label: "Pasang logo", href: "/bisnis/toko" },
    { done: products.length >= 3, label: `Tambah minimal 3 produk (${products.length}/3)`, href: "/bisnis/produk" },
    { done: products.some((p) => p.photos.length > 0), label: "Beri foto produk", href: "/bisnis/produk" },
    { done: products.length > 0 && products.every((p) => Number(p.cost ?? 0) > 0), label: "Isi modal per produk (untuk laporan laba)", href: "/bisnis/produk" },
    { done: shop.disc_free + shop.disc_plus + shop.disc_pro > 0, label: "Beri harga khusus member (opsional)", href: "/bisnis/toko" },
    { done: shop.published, label: "Tayangkan etalase", href: "/bisnis/toko" },
  ];
  const progress = steps.filter((s) => s.done).length;
  const low = products.filter(lowStock);

  return (
    <>
      {!seller && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold-soft p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <div className="flex-1">
            <p className="font-bold text-heading">Etalase Anda sedang istirahat</p>
            <p className="text-muted">Masa Plus Anda sudah berakhir, jadi etalase tidak tampil untuk pembeli. Data toko, produk, dan pesanan tetap aman.</p>
          </div>
          <Link href="/paket" className="btn-gold shrink-0"><Crown className="h-4 w-4" /> Aktifkan</Link>
        </div>
      )}

      <section className="relative overflow-hidden rounded-3xl p-5 text-white shadow-lift lg:p-7" style={{ background: `radial-gradient(120% 140% at 0% 0%, ${t.a} 0%, ${t.b} 100%)` }}>
        {shop.cover_url && <img src={shop.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />}
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white/15 ring-2 ring-white/30">
              {shop.logo_url ? <img src={shop.logo_url} alt="" className="h-full w-full object-cover" /> : <Store className="h-7 w-7" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-bold lg:text-2xl">{shop.name}</h1>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${shop.published && seller ? "bg-success text-white" : "bg-white/20 text-white"}`}>{shop.published && seller ? "● Tayang" : "Belum tayang"}</span>
              </div>
              <p className="mt-0.5 truncate text-sm text-white/75">eclub.co.id/toko/{shop.slug}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`/toko/${shop.slug}`} target="_blank" className="btn bg-white text-heading hover:bg-white/90"><Eye className="h-4 w-4" /> Lihat</a>
            <CopyButton text={link} label="Salin link" />
            <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" className="btn text-white" style={{ background: "#25D366" }}><Share2 className="h-4 w-4" /> Bagikan</a>
          </div>
        </div>
        {!shop.published && shop.whatsapp && (
          <form action={togglePublish} className="relative mt-4">
            <input type="hidden" name="on" value="1" />
            <button className="btn bg-gold text-heading">Tayangkan sekarang</button>
          </form>
        )}
      </section>

      <div className="mt-5 grid grid-cols-4 gap-2">
        {[
          { href: "/bisnis/kasir", icon: ScanLine, label: "Kasir", main: true },
          { href: "/bisnis/stok", icon: Boxes, label: "Stok" },
          { href: "/bisnis/pelanggan", icon: Users, label: "Pelanggan" },
          { href: "/bisnis/laporan", icon: BarChart3, label: "Laporan" },
        ].map((a) => (
          <Link key={a.href} href={a.href} className={`flex flex-col items-center gap-1.5 rounded-2xl p-3 text-center text-xs font-bold transition hover:-translate-y-0.5 ${a.main ? "bg-brand text-white shadow-lift" : "card text-heading"}`}>
            <a.icon className={`h-6 w-6 ${a.main ? "text-gold" : "text-brand"}`} />
            {a.label}
          </Link>
        ))}
      </div>

      {low.length > 0 && (
        <Link href="/bisnis/stok" className="mt-4 flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-4 text-sm hover:border-danger/50">
          <AlertTriangle className="h-5 w-5 shrink-0 text-danger" />
          <span className="flex-1"><b className="text-heading">{low.length} produk stoknya menipis:</b> <span className="text-muted">{low.slice(0, 3).map((p) => p.name).join(", ")}{low.length > 3 ? ", …" : ""}</span></span>
          <ArrowRight className="h-4 w-4 text-muted" />
        </Link>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: Receipt, label: "Pesanan baru", value: String(fresh.length), href: "/bisnis/pesanan", tone: fresh.length ? "text-brand" : "text-heading" },
          { icon: TrendingUp, label: "Omzet bulan ini", value: rupiah(sales.total), href: "/bisnis/laporan", tone: "text-success" },
          { icon: Eye, label: "Kunjungan etalase", value: shop.views.toLocaleString("id-ID"), href: `/toko/${shop.slug}`, tone: "text-heading" },
          { icon: Package, label: "Produk aktif", value: String(products.filter((p) => p.available).length), href: "/bisnis/produk", tone: "text-heading" },
        ].map((s) => (
          <Link key={s.label} href={s.href} className="card p-4 transition hover:-translate-y-0.5 hover:shadow-lift">
            <s.icon className="h-5 w-5 text-gold" />
            <p className={`mt-2 text-xl font-extrabold ${s.tone}`}>{s.value}</p>
            <p className="text-xs text-muted">{s.label}</p>
          </Link>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-heading">Pesanan berjalan</h2>
              <Link href="/bisnis/pesanan" className="text-sm font-semibold text-brand">Semua</Link>
            </div>
            {active.length ? (
              <ul className="mt-3 divide-y divide-line">
                {active.slice(0, 6).map((o) => (
                  <li key={o.id}>
                    <Link href={`/bisnis/pesanan/${o.id}`} className="flex items-center gap-3 py-3 hover:text-brand">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS[o.status].dot}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{o.buyer_name} · #{o.code}</span>
                        <span className="block truncate text-xs text-muted">{o.items.map((i) => `${i.qty}x ${i.name}`).join(", ")}</span>
                      </span>
                      <span className="text-right">
                        <span className="block text-sm font-bold text-heading">{rupiah(o.total)}</span>
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS[o.status].tone}`}>{STATUS[o.status].label}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-xl bg-paper p-4 text-sm text-muted">Belum ada pesanan berjalan. Bagikan link etalase ke status WhatsApp dan Instagram Anda supaya pembeli mulai datang.</p>
            )}
          </section>
          {products.length === 0 && (
            <Link href="/bisnis/produk" className="card flex items-center gap-4 border-dashed p-5 hover:border-brand/40">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gold-soft text-brand"><Plus className="h-6 w-6" /></span>
              <span className="flex-1"><span className="block font-bold text-heading">Tambahkan produk pertama</span><span className="text-sm text-muted">Foto, harga, deskripsi. Bisa ambil dari daftar HPP Anda.</span></span>
              <ArrowRight className="h-5 w-5 text-muted" />
            </Link>
          )}
        </div>
        <div className="space-y-5">
          {progress < steps.length && (
            <section className="card p-5">
              <h2 className="font-bold text-heading">Bisnisku siap jualan</h2>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper"><div className="h-full rounded-full bg-gold" style={{ width: `${(progress / steps.length) * 100}%` }} /></div>
              <ul className="mt-3 space-y-2">
                {steps.map((s) => (
                  <li key={s.label}>
                    <Link href={s.href} className={`flex items-center gap-2 text-sm ${s.done ? "text-muted line-through" : "font-semibold text-heading hover:text-brand"}`}>
                      <span className={`grid h-5 w-5 place-items-center rounded-full ${s.done ? "bg-success text-white" : "border border-line"}`}>{s.done && <Check className="h-3 w-3" />}</span>
                      {s.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-bold text-heading"><Gem className="h-4 w-4 text-gold" /> Usaha ini untuk mimpi</h2>
            {dream ? (
              <Link href={`/goals/${dream.id}`} className="mt-2 block rounded-xl bg-paper p-3 hover:bg-gold-soft">
                <p className="font-semibold text-heading">{dream.title}</p>
                <p className="mt-1 text-xs text-muted">Omzet bulan ini {rupiah(sales.total)} dari {sales.count} transaksi. Sisihkan sebagian keuntungan ke tabungan mimpi ini.</p>
              </Link>
            ) : (
              <p className="mt-2 text-sm text-muted">Pilih mimpi yang ingin dicapai dari usaha ini di <Link href="/bisnis/toko" className="font-semibold text-brand">Pengaturan toko</Link>, supaya setiap pesanan terasa bermakna.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
