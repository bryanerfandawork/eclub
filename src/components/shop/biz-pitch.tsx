import Link from "next/link";
import { Network } from "lucide-react";
import { PlusLock } from "@/components/plus-lock";

/** Ajakan untuk member gratis: Bisnisku (bisnis terhubung penuh) khusus Plus & Pro AI. */
export function BizPitch() {
  return (
    <>
      <PlusLock
        title="Buka Bisnisku: bisnis yang semuanya saling terhubung"
        desc="Dari bahan, produksi, stok, penjualan, sampai laba, pajak, zakat, dan mimpi. Semua nyambung otomatis, jadi Anda cukup mencatat sekali."
        points={[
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
      <Link href="/bisnis/alur" className="card mt-4 flex items-center gap-3 p-4 text-sm hover:border-brand/40">
        <Network className="h-6 w-6 shrink-0 text-gold" />
        <span className="flex-1"><b className="text-heading">Lihat peta alur & tutorial Bisnisku</b><span className="block text-muted">Gambaran lengkap cara semua bagian bisnis saling terhubung. Gratis dilihat.</span></span>
      </Link>
    </>
  );
}
