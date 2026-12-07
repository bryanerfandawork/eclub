"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, Package, Receipt, Store } from "lucide-react";

const TABS = [
  { href: "/bisnis", label: "Ringkasan", icon: LayoutGrid },
  { href: "/bisnis/pesanan", label: "Pesanan", icon: Receipt },
  { href: "/bisnis/produk", label: "Produk", icon: Package },
  { href: "/bisnis/toko", label: "Toko", icon: Store },
];

export function BizTabs({ newOrders }: { newOrders: number }) {
  const path = usePathname();
  return (
    <nav className="no-scrollbar -mx-1 mb-5 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1">
      {TABS.map((t) => {
        const active = t.href === "/bisnis" ? path === "/bisnis" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition ${active ? "bg-brand text-white shadow-soft" : "text-muted hover:bg-paper hover:text-heading"}`}>
            <t.icon className="h-4 w-4" /> {t.label}
            {t.href === "/bisnis/pesanan" && newOrders > 0 && <span className={`rounded-full px-1.5 text-[11px] font-bold ${active ? "bg-white text-brand" : "bg-brand text-white"}`}>{newOrders}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
