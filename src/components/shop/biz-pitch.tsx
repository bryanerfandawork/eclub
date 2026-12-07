import { PlusLock } from "@/components/plus-lock";

/** Ajakan untuk member gratis: Etalase Bisnis khusus Plus & Pro AI. */
export function BizPitch() {
  return (
    <PlusLock
      title="Buka Etalase Bisnis Anda"
      desc="Toko online sendiri dalam 5 menit, tanpa ribet. Pembeli klik pesan, langsung masuk ke WhatsApp Anda, dan pesanannya tercatat rapi."
      points={[
        "Link toko sendiri: eclub.co.id/toko/nama-usaha",
        "Foto produk, harga, harga coret, alamat & Google Maps",
        "Pesanan masuk ke WhatsApp + tercatat di Bisnis Saya",
        "Pesanan selesai langsung masuk Keuangan & mendorong mimpi",
        "Tampil di Etalase Bisnis Member EClub, dilihat ribuan member",
        "Atur harga khusus member Gratis, Plus, dan Pro AI",
      ]}
    />
  );
}
