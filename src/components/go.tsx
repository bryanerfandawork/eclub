"use client";

import { useEffect } from "react";

/**
 * Pindah halaman dari dalam page.tsx, pengganti redirect().
 * Halaman di (app) dikirim bertahap (ada loading.tsx), jadi redirect() di sana baru dijalankan di HP saat
 * halaman masih disiapkan. Next.js 15 lalu bisa berhenti dengan layar putih "Application error" (React #310)
 * bila halamannya dibuka langsung, mis. dari notifikasi atau setelah dimuat ulang. Memuat ulang ke tujuan selalu aman.
 */
export function Go({ to }: { to: string }) {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);
  return (
    <p className="py-16 text-center text-sm text-muted" role="status">
      Membuka halaman…
    </p>
  );
}
