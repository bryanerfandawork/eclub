import Link from "next/link";
import { ArrowRight, BadgeCheck, Check, MessageCircle, QrCode, Store, Wallet } from "lucide-react";
import { MemberCard } from "@/components/member-card";
import { ShopCard } from "@/components/shop/shop-card";
import { listProducts, listShops } from "@/lib/shop-server";

const EXAMPLES = [
  { name: "Dapur Bu Nisa", tag: "Lauk rumahan, dimasak tiap pagi", cat: "🍱 Makanan", city: "Yogyakarta", disc: "10%", bg: "from-[#8b2220] to-[#4d1110]" },
  { name: "Hijab Kirana", tag: "Hijab voal premium, adem & rapi", cat: "👗 Fashion", city: "Sleman", disc: "15%", bg: "from-[#2f7d5b] to-[#123a2a]" },
  { name: "Jasa Desain Raka", tag: "Logo & konten UMKM, 2 hari jadi", cat: "🛠️ Jasa", city: "Bandung", disc: "20%", bg: "from-[#1f5f9e] to-[#0d2a4a]" },
];

/** Halaman depan: Etalase Bisnis Member + Kartu Member. Menampilkan usaha member yang sudah tayang. */
export async function EtalaseSection() {
  const shops = await listShops({ limit: 12 });
  const products = await listProducts(shops.map((s) => s.id), { limit: 60 });
  return (
    <section id="etalase" className="mt-20 scroll-mt-20 overflow-hidden bg-[radial-gradient(120%_120%_at_0%_0%,#fbf4ea_0%,#faf7f5_60%)] py-20 lg:mt-28 lg:py-28">
      <div className="mx-auto max-w-6xl px-5 lg:px-10">
        <div className="grid items-end gap-6 lg:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <p className="eyebrow">Baru · Etalase Bisnis Member EClub</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">Usaha Anda tampil online. Member saling dukung, saling hemat.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">Member Plus mendapat etalase online sendiri dalam 5 menit. Pembeli klik pesan, langsung masuk WhatsApp Anda, dan setiap pesanan selesai otomatis tercatat di keuangan usaha.</p>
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
              { icon: Wallet, t: "Tercatat otomatis", d: "Ubah status, ubah item, lalu Selesai: uang langsung masuk kantong di Keuangan." },
              { icon: BadgeCheck, t: "Harga khusus member", d: "Atur diskon untuk member Gratis, Plus, dan Pro AI. Terpasang otomatis saat mereka masuk." },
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
            <p className="mt-2 text-sm text-white/75">Nomor berisi tahun bergabung, kode plat daerah, dan urutan Anda se-Indonesia. Tunjukkan QR di kasir merchant EClub untuk harga member. Kartu memuat foto, nama, dan tingkat member, dan bisa dicetak seperti kartu ATM. QR-nya dikunci khusus, jadi tidak bisa dipalsukan.</p>
            <div className="mt-6">
              <MemberCard no="26AB000027" name="Nisa Rahmawati" tier="plus" since={2026} compact />
            </div>
            <ul className="mt-6 grid gap-2 text-sm text-white/90 sm:grid-cols-2">
              {["Gratis: kartu + harga member", "Plus & Pro AI: diskon lebih besar", "Plus: buka etalase & jadi merchant", "Cek keaslian member cukup scan"].map((t) => (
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
