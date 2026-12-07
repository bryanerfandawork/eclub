import Link from "next/link";
import { ArrowRight, BadgeCheck, BarChart3, Boxes, Check, MessageCircle, QrCode, ScanLine, Sparkles, Store, Users, Wallet } from "lucide-react";
import { MemberCard } from "@/components/member-card";
import { ShopCard } from "@/components/shop/shop-card";
import { listProducts, listShops } from "@/lib/shop-server";

const EXAMPLES = [
  { name: "Dapur Bu Nisa", tag: "Lauk rumahan, dimasak tiap pagi", cat: "🍱 Makanan", city: "Yogyakarta", disc: "10%", bg: "from-[#8b2220] to-[#4d1110]" },
  { name: "Hijab Kirana", tag: "Hijab voal premium, adem & rapi", cat: "👗 Fashion", city: "Sleman", disc: "15%", bg: "from-[#2f7d5b] to-[#123a2a]" },
  { name: "Jasa Desain Raka", tag: "Logo & konten UMKM, 2 hari jadi", cat: "🛠️ Jasa", city: "Bandung", disc: "20%", bg: "from-[#1f5f9e] to-[#0d2a4a]" },
];

/** Halaman depan: Bisnisku (kasir, stok, laporan) + Etalase Bisnis Member + Kartu Member. */
export async function EtalaseSection() {
  const shops = await listShops({ limit: 12 });
  const products = await listProducts(shops.map((s) => s.id), { limit: 60 });
  return (
    <section id="bisnisku" className="mt-20 scroll-mt-20 overflow-hidden bg-[radial-gradient(120%_120%_at_0%_0%,#fbf4ea_0%,#faf7f5_60%)] py-20 lg:mt-28 lg:py-28">
      <div className="mx-auto max-w-6xl px-5 lg:px-10">
        {/* Bisnisku: kasir, stok, laporan */}
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="eyebrow">Baru · Bisnisku</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Kasir, stok, pelanggan & laporan laba. Cukup dari HP.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">Tidak perlu lagi aplikasi kasir terpisah, buku stok, dan catatan keuangan yang tidak nyambung. Di Bisnisku, satu ketukan &quot;Bayar&quot; langsung mengurangi stok, mencatat pelanggan, dan memasukkan uang ke dompet usaha Anda. Laporan laba jadi sendiri.</p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                { icon: ScanLine, t: "Kasir di HP", d: "Pilih produk, scan Kartu Member, diskon terpasang otomatis, kirim struk lewat WhatsApp." },
                { icon: Boxes, t: "Stok & modal", d: "Sisa barang terlihat, ada pengingat stok menipis. Belanja stok otomatis jadi uang keluar." },
                { icon: Users, t: "Data pelanggan", d: "Siapa yang sering belanja, siapa yang lama tidak kembali. Sapa dengan satu ketukan." },
                { icon: BarChart3, t: "Laporan laba", d: "Omzet, modal, laba per produk, jam paling ramai. Tersambung ke laporan keuangan lengkap." },
              ].map(({ icon: Icon, t, d }) => (
                <li key={t} className="flex gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-soft text-brand"><Icon className="h-5 w-5" /></span>
                  <span><b className="block text-heading">{t}</b><span className="text-sm leading-relaxed text-muted">{d}</span></span>
                </li>
              ))}
            </ul>
            <p className="mt-6 flex items-start gap-2 rounded-2xl bg-brand/5 p-4 text-sm text-heading"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><span><b>Pro AI membaca angka usaha Anda</b> lalu menjelaskan produk mana yang paling untung, apa yang menggerus laba, dan 3 strategi berikutnya yang langsung bisa jadi rencana.</span></p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/daftar" className="btn-primary">Coba Bisnisku <ArrowRight className="h-4 w-4" /></Link>
              <a href="#paket" className="btn-ghost">Termasuk di Plus & Pro AI</a>
            </div>
          </div>
          {/* Mockup kasir */}
          <div className="relative mx-auto w-full max-w-sm">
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
                <div className="flex justify-between text-muted"><span>Subtotal</span><span>Rp108.000</span></div>
                <div className="flex justify-between text-success"><span>Diskon member 10%</span><span>-Rp10.800</span></div>
                <div className="flex items-end justify-between pt-1"><b className="text-heading">Total</b><b className="text-2xl text-brand">Rp97.200</b></div>
                <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px] font-semibold">
                  {["Kas toko", "BCA usaha", "QRIS/OVO"].map((k, i) => <span key={k} className={`rounded-lg border px-1 py-1.5 ${i === 0 ? "border-brand bg-brand/5 text-brand" : "border-line text-muted"}`}>{k}</span>)}
                </div>
                <span className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-2.5 font-bold text-white"><Wallet className="h-4 w-4" /> Bayar Rp97.200</span>
              </div>
            </div>
            <div className="absolute -top-4 -left-3 hidden rounded-2xl bg-white px-3 py-2 text-xs font-semibold text-heading shadow-lift sm:block">📦 Stok berkurang otomatis</div>
            <div className="absolute -bottom-4 -right-3 hidden rounded-2xl bg-white px-3 py-2 text-xs font-semibold text-success shadow-lift sm:block">✓ Masuk Keuangan</div>
          </div>
        </div>

        <div id="etalase" className="mt-20 grid scroll-mt-20 items-end gap-6 lg:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <p className="eyebrow">Etalase Bisnis Member EClub</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Usaha Anda tampil online. Member saling dukung, saling hemat.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">Produk yang sama di Kasir langsung jadi etalase online sendiri. Pembeli klik pesan, masuk WhatsApp Anda, dan setiap pesanan selesai otomatis tercatat di keuangan usaha.</p>
          </div>
          <Link href="/etalase" className="btn-ghost shrink-0">Lihat semua usaha member <ArrowRight className="h-4 w-4" /></Link>
        </div>

        {/* Carousel usaha member */}
        <div className="no-scrollbar -mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 lg:-mx-10 lg:px-10">
          {shops.length > 0
            ? shops.map((s) => <ShopCard key={s.id} shop={s} products={products.filter((p) => p.shop_id === s.id)} className="w-[270px] shrink-0 snap-start sm:w-[300px]" />)
            : EXAMPLES.map((e) => (
                <div key={e.name} className="card w-[270px] shrink-0 snap-start overflow-hidden sm:w-[300px]">
                  <div className={`relative h-28 bg-gradient-to-br ${e.bg}`}>
                    <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-heading">Contoh</span>
                    <span className="absolute right-2 top-2 rounded-full bg-success px-2 py-0.5 text-[11px] font-bold text-white">Member hemat s.d. {e.disc}</span>
                  </div>
                  <div className="px-4 pb-4">
                    <div className="-mt-7 grid h-14 w-14 place-items-center rounded-2xl border-4 border-white bg-gold-soft text-brand shadow-soft"><Store className="h-6 w-6" /></div>
                    <p className="mt-2 font-bold text-heading">{e.name}</p>
                    <p className="text-sm text-muted">{e.tag}</p>
                    <div className="mt-2 flex gap-1.5 text-[11px] font-semibold text-muted"><span className="rounded-full bg-paper px-2 py-0.5">{e.cat}</span><span className="rounded-full bg-paper px-2 py-0.5">📍 {e.city}</span></div>
                  </div>
                </div>
              ))}
          <Link href="/etalase" className="card grid w-[200px] shrink-0 snap-start place-items-center border-dashed p-6 text-center hover:border-brand/40">
            <span>
              <Store className="mx-auto h-8 w-8 text-gold" />
              <span className="mt-2 block font-bold text-heading">Lihat lainnya</span>
              <span className="text-xs text-muted">Masuk ke Etalase EClub</span>
            </span>
          </Link>
        </div>

        <div className="mt-10 grid items-center gap-8 lg:grid-cols-2">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: Store, t: "Link toko sendiri", d: "eclub.co.id/toko/nama-usaha. Foto produk, harga, harga coret, Maps & jam buka." },
              { icon: MessageCircle, t: "Pesan langsung ke WA", d: "Pesanan masuk rapi ke WhatsApp Anda, tanpa potongan komisi." },
              { icon: Wallet, t: "Tercatat otomatis", d: "Pesanan selesai: uang masuk kantong di Keuangan, stok berkurang, pembeli masuk daftar pelanggan." },
              { icon: BadgeCheck, t: "Harga khusus member", d: "Atur diskon untuk member Gratis, Plus, dan Pro AI. Otomatis saat mereka masuk, lewat kode diskon, atau scan kartu di Kasir." },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="card p-5">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gold-soft text-brand"><Icon className="h-5 w-5" /></span>
                <h3 className="mt-3 font-bold text-heading">{t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
          <div className="rounded-3xl bg-heading p-6 text-white shadow-lift lg:p-8">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold"><QrCode className="h-4 w-4" /> Kartu Member EClub · untuk semua</p>
            <h3 className="mt-2 text-2xl font-bold">Setiap member punya nomor & kartu digital</h3>
            <p className="mt-2 text-sm text-white/75">Nomor berisi tahun bergabung, kode plat daerah, dan urutan Anda se-Indonesia. Tunjukkan QR di kasir merchant EClub: sekali scan, diskon member langsung terpasang. Kartu memuat foto, nama, dan tingkat member, dan bisa dicetak seperti kartu ATM. QR-nya dikunci khusus, jadi tidak bisa dipalsukan.</p>
            <div className="mt-6">
              <MemberCard no="26AB000027" name="Nisa Rahmawati" tier="plus" since={2026} compact />
            </div>
            <ul className="mt-6 grid gap-2 text-sm text-white/90 sm:grid-cols-2">
              {["Gratis: kartu + harga member", "Plus & Pro AI: diskon lebih besar", "Plus: buka Bisnisku & jadi merchant", "Cek keaslian member cukup scan"].map((t) => (
                <li key={t} className="flex items-center gap-2"><Check className="h-4 w-4 text-gold" /> {t}</li>
              ))}
            </ul>
            <Link href="/daftar" className="btn-gold mt-6 w-full sm:w-auto">Daftar gratis & dapatkan nomor member</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
