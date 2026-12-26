import Link from "next/link";
import { Network } from "lucide-react";
import { BundleSample } from "@/components/shop/bundle-sheet";
import { PlusLock } from "@/components/plus-lock";

/** Contoh produk bervarian, supaya member gratis melihat hasilnya sebelum memilih Plus. Bukan produk sungguhan. */
function VariantSample() {
  return (
    <div className="card mt-4 p-4">
      <p className="text-xs font-semibold text-muted">Contoh produk di Bisnisku</p>
      <div className="mt-2 flex gap-3">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-3xl" aria-hidden>👕</span>
        <div className="min-w-0 flex-1 text-sm">
          <b className="text-heading">Kaos Anak & Dewasa</b>
          <p><b className="text-brand">Rp90.000</b> <s className="text-xs text-muted">Rp100.000</s> <span className="rounded-full bg-success/10 px-1.5 py-0.5 text-[11px] font-bold text-success">Hemat 10%</span></p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[["Anak S", 6], ["Anak M", 4], ["M", 8], ["L", 5], ["XL", 3], ["XXL", 0]].map(([size, stock]) => (
              <span key={size} className={`rounded-lg px-2 py-1 text-xs ring-1 ring-line ${stock ? "text-heading" : "text-muted line-through"}`}>{size}{stock ? ` · ${stock}` : ""}</span>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">Angka = sisa stok tiap ukuran. Jenis lain punya pilihannya sendiri: sepatu 36 sampai 44, rasa, berat, paket jasa.</p>
        </div>
      </div>
    </div>
  );
}

/** Ajakan untuk member gratis: Bisnisku (bisnis terhubung penuh) khusus Plus & Pro AI. */
export function BizPitch() {
  return (
    <>
      <PlusLock
        title="Buka Bisnisku: bisnis yang semuanya saling terhubung"
        desc="Dari bahan, produksi, stok, penjualan, sampai laba, pajak, zakat, dan mimpi. Semua nyambung otomatis, jadi Anda cukup mencatat sekali."
        points={[
          "Produk dengan ukuran, warna, atau rasa, stoknya dihitung per varian. Unggah puluhan produk sekaligus dari foto",
          "Paket hemat dari beberapa produk: stok, modal, dan untungnya terhitung sendiri dari isinya",
          "Etalase online + Kasir di HP, uang langsung masuk Keuangan",
          "Semua transaksi terekam. Kasir mau ubah atau batal harus Anda ACC dulu",
          "Shift tim: siapa bertugas, jam berapa, jualan berapa, dan uang lacinya pas atau tidak. Tim cukup akun gratis",
          "Nota ke WhatsApp atau printer Bluetooth, lengkap dengan nama kasir",
          "Profil toko lengkap: jam buka per hari, galeri, promo, ulasan pembeli, dan berapa orang yang melihat",
          "Resep bahan → HPP per produk otomatis, harga jual & untung per pcs",
          "Stok menipis → tim produksi dapat notifikasi + tugas di Aktivitas, selesai → stok bertambah sendiri",
          "Hubungkan banyak Aktivitas (produksi, marketing) & buku keuangan, gaji karyawan + slip",
          "Laporan omzet, laba, perkiraan pajak, usulan zakat & pembagian laba sekali klik ke dompet & mimpi",
          "Checklist izin usaha (NIB, halal, PIRT, BPOM, merek) + Pro AI menganalisa kelayakan & izin",
        ]}
      />
      <VariantSample />
      <div className="mt-4"><BundleSample /></div>
      <Link href="/bisnis/alur" className="card mt-4 flex items-center gap-3 p-4 text-sm hover:border-brand/40">
        <Network className="h-6 w-6 shrink-0 text-gold" />
        <span className="flex-1"><b className="text-heading">Lihat peta alur & tutorial Bisnisku</b><span className="block text-muted">Gambaran lengkap cara semua bagian bisnis saling terhubung. Gratis dilihat.</span></span>
      </Link>
    </>
  );
}
