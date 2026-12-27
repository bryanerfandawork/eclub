"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { openMenu, readUse } from "@/components/menu-sheet";

const SHOWN = 4;
/** Baru mengikuti kebiasaan setelah menu itu dibuka beberapa kali, supaya ikon tidak pindah-pindah. */
const MIN_USE = 5;

/**
 * Ikon menu di Hari ini: satu baris, 4 yang paling sering dibuka member ini + Semua (27 Des 2026, Ridha).
 * Hitungannya dari MenuUsageTracker (disimpan di HP). Urutannya tetap mengikuti `items`.
 */
export function ServiceGrid({ items }: { items: [string, string, string][] }) {
  const [use, setUse] = useState<Record<string, number>>({});
  useEffect(() => setUse(readUse()), []);
  const score = (href: string) => {
    const base = href.split(/[?#]/)[0];
    const n = Object.entries(use).reduce((sum, [k, v]) => (k === base || k.startsWith(`${base}/`) ? sum + v : sum), 0);
    return n >= MIN_USE ? n : 0;
  };
  const top = items
    .map(([, , href], i) => ({ i, n: score(href) }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, SHOWN)
    .map((x) => x.i);
  return (
    <nav aria-label="Menu" className="grid grid-cols-5 gap-2">
      {items
        .filter((_, i) => top.includes(i))
        .map(([icon, label, href]) => (
          <Link key={href} href={href} className="flex flex-col items-center gap-1.5 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-card text-2xl shadow-soft ring-1 ring-line transition active:scale-95">{icon}</span>
            <span className="line-clamp-1 text-xs font-semibold text-heading">{label}</span>
          </Link>
        ))}
      <button type="button" onClick={openMenu} className="flex flex-col items-center gap-1.5 text-center" data-tour="menu-strip" data-no-busy>
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand text-xl text-white shadow-soft transition active:scale-95">⋯</span>
        <span className="text-xs font-semibold text-heading">Semua</span>
      </button>
    </nav>
  );
}
