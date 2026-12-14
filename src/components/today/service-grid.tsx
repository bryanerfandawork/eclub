"use client";

import Link from "next/link";
import { openMenu } from "@/components/menu-sheet";

/** Ikon layanan unggulan di Hari ini (seperti beranda aplikasi besar): 7 layanan + Semua (daftar menu lengkap). */
export function ServiceGrid({ items }: { items: [string, string, string][] }) {
  return (
    <nav aria-label="Layanan" className="grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-8">
      {items.slice(0, 7).map(([icon, label, href]) => (
        <Link key={href} href={href} className="flex flex-col items-center gap-1 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-card text-2xl shadow-soft ring-1 ring-line transition active:scale-95">{icon}</span>
          <span className="line-clamp-1 text-[11px] font-semibold text-heading">{label}</span>
        </Link>
      ))}
      <button type="button" onClick={openMenu} className="flex flex-col items-center gap-1 text-center" data-tour="menu-strip" data-no-busy>
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand text-xl text-white shadow-soft transition active:scale-95">⋯</span>
        <span className="text-[11px] font-semibold text-heading">Semua</span>
      </button>
    </nav>
  );
}
