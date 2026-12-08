import { PlusLock } from "@/components/plus-lock";

/** Ajakan untuk member gratis: Bisnisku khusus Plus & Pro AI. */
export function BizPitch() {
  return (
    <PlusLock
      title="Buka Bisnisku: toko, kasir & laporan dalam satu tempat"
      desc="Jualan online dan di tempat jadi rapi tanpa aplikasi tambahan. Setiap penjualan otomatis masuk Keuangan dan mendorong mimpi Anda."
      points={[
        "Etalase online sendiri: eclub.co.id/toko/nama-usaha, pesanan langsung ke WhatsApp",
        "Kasir di HP: pilih produk, pindai Kartu Member, diskon otomatis, struk WA",
        "Uang masuk ke dompet pilihan dan tercatat di Keuangan tanpa ketik ulang",
        "Stok & modal: tahu sisa barang, belanja stok jadi uang keluar otomatis",
        "Data pelanggan & laporan laba per produk",
        "Pro AI membaca angka usaha Anda lalu memberi strategi berikutnya",
      ]}
    />
  );
}
