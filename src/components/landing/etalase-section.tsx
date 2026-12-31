import Link from "next/link";
import { ArrowRight, BarChart3, Boxes, Clock, Factory, Gift, Images, Landmark, QrCode, ScanLine, ShieldCheck, Star, Store, Wallet, Users } from "lucide-react";
import { ShopCard } from "@/components/shop/shop-card";
import { listProducts, listShops } from "@/lib/shop-server";

const EXAMPLES = [
  { name: "Dapur Bu Nisa", tag: "Lauk rumahan, dimasak tiap pagi", cat: "🍱 Makanan", city: "Yogyakarta", disc: "10%", bg: "from-[#8b2220] to-[#4d1110]" },
  { name: "Hijab Kirana", tag: "Hijab voal premium, adem & rapi", cat: "👗 Fashion", city: "Sleman", disc: "15%", bg: "from-[#2f7d5b] to-[#123a2a]" },
  { name: "Jasa Desain Raka", tag: "Logo & konten UMKM, 2 hari jadi", cat: "🛠️ Jasa", city: "Bandung", disc: "20%", bg: "from-[#1f5f9e] to-[#0d2a4a]" },
];

/** Halaman depan (ringkas): Bisnisku (kasir, stok, laporan) + carousel Etalase Bisnis Member + Kartu Member. */
export async function EtalaseSection() {
  const shops = await listShops({ limit: 12 });
  const products = await listProducts(shops.map((s) => s.id), { limit: 60 });
  return (
    <section id="bisnisku" className="mt-16 scroll-mt-20 overflow-hidden bg-[radial-gradient(120%_120%_at_0%_0%,#fbf4ea_0%,#faf7f5_60%)] py-16 lg:mt-24 lg:py-24">
      <div className="mx-auto max-w-6xl px-5 lg:px-10">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="lg:order-2">
            <p className="eyebrow">Bisnisku</p>
            <h2 className="mt-3 text-3xl leading-tight font-bold tracking-tight text-heading sm:text-4xl">
              Punya usaha? <span className="text-brand">Semua bagian bisnis saling terhubung, cukup dari HP.</span>
            </h2>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">Bahan dan resep menghitung HPP sendiri. Stok menipis, tim produksi langsung diberi tahu. Produksi selesai, stok bertambah. Terjual, laba, pajak, dan zakat terhitung, lalu sebagian laba mengalir ke mimpi Anda. Catat sekali, sisanya jalan sendiri.</p>
            <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-heading">
              {["🧺 Bahan", "🏭 Produksi", "📦 Stok", "🛒 Jual", "💰 Keuangan", "📊 Laba & pajak", "🤲 Zakat", "✨ Mimpi"].map((x, i, a) => (
                <span key={x} className="flex items-center gap-1.5"><span className="rounded-full bg-white px-2.5 py-1 shadow-soft ring-1 ring-line">{x}</span>{i < a.length - 1 && <span className="text-gold">→</span>}</span>
              ))}
            </div>
            <ul className="mt-6 space-y-2.5">
              {[
                [Factory, "Resep bahan → HPP otomatis. Pilih beberapa barang, jadi satu kartu produksi, bahan yang kurang langsung terlihat", "Plus"],
                [ScanLine, "Kasir di HP, 3 langkah selesai. Nota berlogo, desain dan tulisannya bisa diatur, ke WhatsApp atau printer Bluetooth", "Plus"],
                [ShieldCheck, "Semua penjualan terekam. Kasir mau ubah atau batal? Harus Anda ACC dulu", "Plus"],
                [Clock, "Baru: shift tim. Siapa bertugas, jualannya berapa, uang lacinya pas atau tidak", "Plus"],
                [Gift, "Baru: paket hemat dari beberapa produk. Pembeli melihat hematnya, stok tiap isinya berkurang sendiri", "Plus"],
                [Images, "Baru: unggah puluhan produk sekaligus dari foto. Ukuran Anak S sampai XXL, warna, atau rasa tinggal ketuk, stok dihitung per varian", "Plus"],
                [Boxes, "Stok, harga jual & untung per produk, bertambah sendiri dari produksi", "Plus"],
                [Landmark, "Perkiraan pajak, usulan zakat & bagi laba sekali klik, checklist izin (NIB, halal, PIRT, BPOM)", "Plus"],
                [Store, "Etalase online sendiri, pesanan masuk ke WhatsApp tanpa komisi", "Plus"],
                [Star, "Profil toko lengkap: jam buka per hari, galeri, promo, dan ulasan dari pembeli asli", "Plus"],
                [BarChart3, "Laporan laba per produk & pelanggan setia", "Plus"],
                [Users, "Banyak usaha dalam satu tempat + tim dari Aktivitas: ketuk orangnya, bagi tugas atau jadikan kasir/stok dari HP sendiri", "Plus"],
                [Wallet, "Gaji karyawan sekali tekan + slip PDF langsung ke HP karyawan", "Plus"],
                [QrCode, "Nomor & Kartu Member ber-QR + harga khusus member", "Gratis"],
              ].map(([I, t, tier]) => {
                const Icon = I as typeof Store;
                return (
                  <li key={t as string} className="flex items-start gap-2.5 text-[15px] text-ink">
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                    <span className="flex-1">{t as string}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${tier === "Plus" ? "bg-brand text-white" : "bg-success/10 text-success"}`}>{tier as string}</span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/daftar" className="btn-primary px-6 py-3.5 text-[15px]">Coba Bisnisku <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/etalase" className="btn-ghost px-6 py-3.5 text-[15px]">Lihat etalase member</Link>
            </div>
          </div>
          {/* Mockup kasir */}
          <div className="relative mx-auto w-full max-w-sm lg:order-1">
            <div className="absolute -inset-6 rounded-[40px] bg-gradient-to-br from-gold/30 to-brand/20 blur-2xl" />
            <div className="relative overflow-hidden rounded-[32px] border-[6px] border-heading bg-white shadow-lift">
              <div className="flex items-center gap-3 bg-gradient-to-r from-brand-deep to-brand p-3 text-white">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 text-sm font-bold">NR</span>
                <span className="flex-1 text-xs"><b className="block text-sm">Nisa Rahmawati</b><span className="rounded-full bg-gold px-1.5 py-0.5 text-[10px] font-bold text-heading">Member Plus</span> 26AB000027</span>
                <span className="text-right"><b className="block text-lg text-gold">10%</b><span className="text-[10px] text-white/70">diskon</span></span>
              </div>
              <ul className="divide-y divide-line text-sm">
                {[["Nasi box ayam bakar", 3, 25000], ["Es teh jumbo", 3, 6000], ["Sambal bawang", 1, 15000]].map(([n, q, p]) => (
                  <li key={n as string} className="flex items-center gap-2 px-3 py-2.5">
                    <span className="flex-1"><b className="block text-heading">{n}</b><span className="text-xs text-muted">Rp{(p as number).toLocaleString("id-ID")}</span></span>
                    <span className="rounded-lg bg-paper px-2 py-1 text-xs font-bold">{q}x</span>
                    <span className="w-20 text-right font-bold text-heading">Rp{((p as number) * (q as number)).toLocaleString("id-ID")}</span>
                  </li>
                ))}
              </ul>
              <div className="space-y-1 bg-paper/70 p-3 text-sm">
                <div className="flex justify-between text-success"><span>Diskon member 10%</span><span>-Rp10.800</span></div>
                <div className="flex items-end justify-between pt-1"><b className="text-heading">Total</b><b className="text-2xl text-brand">Rp97.200</b></div>
                <span className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-2.5 font-bold text-white"><Wallet className="h-4 w-4" /> Bayar Rp97.200</span>
              </div>
            </div>
            <div className="absolute -top-4 -left-3 rounded-2xl bg-white px-3 py-2 text-xs font-semibold text-heading shadow-lift">📦 Stok berkurang otomatis</div>
            <div className="absolute -right-3 -bottom-4 rounded-2xl bg-white px-3 py-2 text-xs font-semibold text-success shadow-lift">✓ Masuk Keuangan</div>
          </div>
        </div>

        {/* Carousel Etalase Bisnis Member */}
        <div id="etalase" className="mt-16 flex scroll-mt-20 flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Etalase Bisnis Member EClub</p>
            <h3 className="mt-2 text-xl font-bold text-heading sm:text-2xl">Member saling dukung, saling hemat.</h3>
          </div>
          <Link href="/etalase" className="text-sm font-semibold text-brand hover:underline">Lihat semua usaha ›</Link>
        </div>
        <div className="no-scrollbar -mx-5 mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 lg:-mx-10 lg:px-10">
          {shops.length > 0
            ? shops.map((s) => <ShopCard key={s.id} shop={s} products={products.filter((p) => p.shop_id === s.id)} className="w-[260px] shrink-0 snap-start sm:w-[290px]" />)
            : EXAMPLES.map((e) => (
                <div key={e.name} className="card w-[260px] shrink-0 snap-start overflow-hidden sm:w-[290px]">
                  <div className={`relative h-24 bg-gradient-to-br ${e.bg}`}>
                    <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-heading">Contoh</span>
                    <span className="absolute top-2 right-2 rounded-full bg-success px-2 py-0.5 text-[11px] font-bold text-white">Member hemat s.d. {e.disc}</span>
                  </div>
                  <div className="px-4 pb-4">
                    <div className="-mt-7 grid h-14 w-14 place-items-center rounded-2xl border-4 border-white bg-gold-soft text-brand shadow-soft"><Store className="h-6 w-6" /></div>
                    <p className="mt-2 font-bold text-heading">{e.name}</p>
                    <p className="text-sm text-muted">{e.tag}</p>
                    <div className="mt-2 flex gap-1.5 text-[11px] font-semibold text-muted"><span className="rounded-full bg-paper px-2 py-0.5">{e.cat}</span><span className="rounded-full bg-paper px-2 py-0.5">{e.city}</span></div>
                  </div>
                </div>
              ))}
          <Link href="/etalase" className="card grid w-[180px] shrink-0 snap-start place-items-center border-dashed p-6 text-center hover:border-brand/40">
            <span>
              <Store className="mx-auto h-8 w-8 text-gold" />
              <span className="mt-2 block font-bold text-heading">Lihat lainnya</span>
              <span className="text-xs text-muted">Masuk ke Etalase EClub</span>
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
