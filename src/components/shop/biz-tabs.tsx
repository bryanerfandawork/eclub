"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Boxes, LayoutGrid, Package, Receipt, ScanLine, Store, Users } from "lucide-react";

const TABS = [
  { href: "/bisnis", label: "Ringkasan", icon: LayoutGrid },
  { href: "/bisnis/kasir", label: "Kasir", icon: ScanLine },
  { href: "/bisnis/pesanan", label: "Pesanan", icon: Receipt },
  { href: "/bisnis/produk", label: "Produk", icon: Package },
  { href: "/bisnis/stok", label: "Stok", icon: Boxes },
  { href: "/bisnis/pelanggan", label: "Pelanggan", icon: Users },
  { href: "/bisnis/laporan", label: "Laporan", icon: BarChart3 },
  { href: "/bisnis/toko", label: "Toko", icon: Store },
];

export function BizTabs({ newOrders, lowStock = 0 }: { newOrders: number; lowStock?: number }) {
  const path = usePathname();
  return (
    <nav className="no-scrollbar -mx-1 mb-5 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1 print:hidden">
      {TABS.map((t) => {
        const active = t.href === "/bisnis" ? path === "/bisnis" : path.startsWith(t.href);
        const badge = t.href === "/bisnis/pesanan" ? newOrders : t.href === "/bisnis/stok" ? lowStock : 0;
        return (
          <Link key={t.href} href={t.href} className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition ${active ? "bg-brand text-white shadow-soft" : "text-muted hover:bg-paper hover:text-heading"}`}>
            <t.icon className="h-4 w-4" /> {t.label}
            {badge > 0 && <span className={`rounded-full px-1.5 text-[11px] font-bold ${active ? "bg-white text-brand" : t.href === "/bisnis/stok" ? "bg-gold text-heading" : "bg-brand text-white"}`}>{badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
