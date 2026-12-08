"use client";

import { useEffect, useState } from "react";
import { isAndroid, isIos, isMacSafari } from "@/lib/browser";

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{n}</span>
      <span className="leading-relaxed">{children}</span>
    </li>
  );
}

/**
 * Panduan langkah demi langkah membuka blokir notifikasi untuk EClub.
 * Di Android ada dua "kunci": izin notifikasi untuk aplikasi Chrome (di setelan HP)
 * dan izin untuk situs eclub.co.id (di dalam Chrome). Chrome mengingat situs yang
 * sudah ditandai "Diblokir", jadi setelah notifikasi Chrome dinyalakan, situsnya tetap
 * harus diizinkan sendiri.
 */
export function NotifUnblockGuide() {
  const [os, setOs] = useState<"android" | "ios" | "mac-safari" | "other" | null>(null);
  useEffect(() => setOs(isAndroid() ? "android" : isIos() ? "ios" : isMacSafari() ? "mac-safari" : "other"), []);
  if (os === null) return null;

  if (os === "ios")
    return (
      <div className="mt-4 space-y-4 text-sm text-ink">
        <ol className="space-y-3">
          <Step n={1}>
            Buka aplikasi <b>Pengaturan</b> iPhone &gt; <b>Notifikasi</b>.
          </Step>
          <Step n={2}>
            Cari <b>EClub</b> di daftar aplikasi, ketuk, lalu nyalakan <b>Izinkan Notifikasi</b>.
          </Step>
          <Step n={3}>Kembali ke EClub. Halaman akan mengecek ulang dengan sendirinya.</Step>
        </ol>
        <div className="rounded-xl bg-paper p-3 text-xs leading-relaxed text-muted">
          <p className="font-semibold text-heading">EClub tidak ada di daftar Notifikasi?</p>
          <p className="mt-1">
            Tekan lama ikon EClub di layar utama &gt; <b>Hapus</b>. Lalu pasang lagi dari Safari atau Chrome: <b>Bagikan</b> &gt; <b>Tambah ke Layar Utama</b>, buka ikonnya, dan pilih <b>Izinkan</b>.
            Data Anda aman, karena tersimpan di akun, bukan di ikon.
          </p>
        </div>
      </div>
    );

  if (os === "mac-safari")
    return (
      <ol className="mt-4 space-y-3 text-sm text-ink">
        <Step n={1}>
          Di menu atas, klik <b>Safari</b> &gt; <b>Pengaturan</b> (Settings) &gt; tab <b>Situs Web</b> (Websites).
        </Step>
        <Step n={2}>
          Pilih <b>Notifikasi</b> di kiri, cari <b>eclub.co.id</b>, ubah menjadi <b>Izinkan</b>.
        </Step>
        <Step n={3}>Kembali ke halaman ini. Halaman akan mengecek ulang dengan sendirinya.</Step>
      </ol>
    );

  if (os === "other")
    return (
      <ol className="mt-4 space-y-3 text-sm text-ink">
        <Step n={1}>
          Klik ikon di <b>kiri alamat</b> situs (gembok atau ikon pengaturan) di bagian atas browser.
        </Step>
        <Step n={2}>
          Cari <b>Notifikasi</b>, ubah menjadi <b>Izinkan</b>.
        </Step>
        <Step n={3}>Kembali ke halaman ini. Halaman akan mengecek ulang dengan sendirinya.</Step>
      </ol>
    );

  return (
    <div className="mt-4 space-y-4 text-sm text-ink">
      <div>
        <p className="font-semibold text-heading">A. Izinkan EClub di Chrome</p>
        <ol className="mt-2 space-y-3">
          <Step n={1}>
            Di Chrome, ketuk ikon di <b>kiri alamat</b> eclub.co.id (ikon gembok atau ikon pengaturan bergaris).
          </Step>
          <Step n={2}>
            Ketuk <b>Izin</b> (Permissions), lalu nyalakan <b>Notifikasi</b>. Kalau ada tombol <b>Reset izin</b>, ketuk itu juga.
          </Step>
          <Step n={3}>
            Cara lain: ketuk <b>⋮</b> (titik tiga) &gt; <b>Setelan</b> &gt; <b>Setelan situs</b> &gt; <b>Notifikasi</b> &gt; cari <b>eclub.co.id</b> di bagian Diblokir &gt; pilih <b>Izinkan</b>.
          </Step>
        </ol>
      </div>
      <div>
        <p className="font-semibold text-heading">B. Pastikan notifikasi Chrome di HP menyala</p>
        <ol className="mt-2 space-y-3">
          <Step n={1}>
            Buka <b>Setelan HP</b> &gt; <b>Aplikasi</b> &gt; <b>Chrome</b> &gt; <b>Notifikasi</b> &gt; nyalakan.
          </Step>
        </ol>
      </div>
      <p className="rounded-xl bg-paper p-3 text-xs leading-relaxed text-muted">
        Kenapa EClub tetap diblokir setelah notifikasi Chrome dinyalakan? Chrome mengingat situs yang pernah ditandai &quot;Diblokir&quot;.
        Jadi selain menyalakan notifikasi Chrome (B), EClub juga perlu diizinkan sendiri (A). Setelah itu kembali ke halaman ini, halaman akan mengecek ulang dengan sendirinya.
      </p>
    </div>
  );
}
