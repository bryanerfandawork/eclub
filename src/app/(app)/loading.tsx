"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { pageTitle } from "@/lib/page-titles";

/**
 * Tampil seketika begitu tautan ditekan: judul halaman tujuan + bayangan isinya, supaya tidak terasa kosong (Ridha, 31 Des 2026).
 * Folder yang punya halaman di dalamnya (keuangan, tim, ...) mengekspor ulang file ini. Tanpa itu, pindah halaman di dalam
 * folder yang sama tidak menampilkan apa pun sampai datanya selesai.
 */
export default function Loading() {
  const title = pageTitle(usePathname());
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Memuat">
      {title ? (
        <h1 className="text-[26px] font-bold tracking-tight text-heading lg:text-[32px]">{title}</h1>
      ) : (
        <div className="h-8 w-56 max-w-full animate-pulse rounded-xl bg-line/70" />
      )}
      {slow && (
        <p className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-sm text-muted">
          Masih memuat. Internetnya mungkin sedang lambat.
          <button type="button" onClick={() => window.location.reload()} className="shrink-0 font-semibold text-brand">
            Muat ulang
          </button>
        </p>
      )}
      <div className="animate-pulse space-y-4" aria-hidden>
        <div className="space-y-3 rounded-2xl border border-line bg-card p-5">
          <div className="h-4 w-1/3 rounded-full bg-line/80" />
          <div className="h-7 w-2/3 rounded-lg bg-line/60" />
          <div className="h-2.5 w-full rounded-full bg-gold-soft" />
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4">
            <div className="h-10 w-10 shrink-0 rounded-full bg-line/70" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-3/5 rounded-full bg-line/80" />
              <div className="h-3 w-2/5 rounded-full bg-line/50" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
