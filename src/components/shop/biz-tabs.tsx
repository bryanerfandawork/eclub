"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { BarChart3, Boxes, CalendarClock, Factory, Landmark, LayoutGrid, Network, Package, Plus, Receipt, ScanLine, HandCoins, Store, UserCog, Users, Wallet } from "lucide-react";

// perm: null = semua yang boleh membuka; "owner" = hanya pemilik; selain itu peran operator (SQL 098).
const TABS = [
  { href: "/bisnis", label: "Ringkasan", icon: LayoutGrid, perm: null },
  { href: "/bisnis/kasir", label: "Kasir", icon: ScanLine, perm: "kasir" },
  { href: "/bisnis/pesanan", label: "Pesanan", icon: Receipt, perm: "kasir" },
  { href: "/bisnis/shift", label: "Shift", icon: CalendarClock, perm: null },
  { href: "/bisnis/produk", label: "Produk", icon: Package, perm: "produk" },
  { href: "/bisnis/stok", label: "Stok", icon: Boxes, perm: "stok" },
  { href: "/bisnis/produksi", label: "Produksi", icon: Factory, perm: "stok" },
  { href: "/bisnis/pelanggan", label: "Pelanggan", icon: Users, perm: "kasir" },
  { href: "/bisnis/laporan", label: "Laporan", icon: BarChart3, perm: "laporan" },
  { href: "/bisnis/gaji", label: "Gaji", icon: Wallet, perm: "gaji" },
  { href: "/keuangan/tagihan", label: "Tagihan & Piutang", icon: HandCoins, perm: "debt" },
  { href: "/bisnis/legal", label: "Legal & Pajak", icon: Landmark, perm: "owner" },
  { href: "/bisnis/terhubung", label: "Terhubung", icon: Network, perm: "owner" },
  { href: "/bisnis/tim", label: "Tim", icon: UserCog, perm: "owner" },
  { href: "/bisnis/toko", label: "Toko", icon: Store, perm: "owner" },
];

type Ref = { id: string; name: string; mine: boolean };

export function BizTabs({ newOrders, lowStock = 0, owner = true, perms = [], shops = [], activeId, canAdd = false, debtBook }: { newOrders: number; lowStock?: number; owner?: boolean; perms?: string[]; shops?: Ref[]; activeId?: string; canAdd?: boolean; /** Buku usaha tempat utang & piutang bisnis ini dicatat (SQL 132). */ debtBook?: string | null }) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // Di HP, geser baris menu supaya menu yang sedang dibuka terlihat utuh.
  useEffect(() => {
    const n = nav.current, a = n?.querySelector<HTMLElement>("[aria-current]");
    if (n && a) n.scrollLeft = a.offsetLeft - n.offsetLeft - (n.clientWidth - a.offsetWidth) / 2;
  }, [path]);
  // Pemberitahuan stok, produksi, dan ulasan membawa bisnisnya di #bisnis-<id> (SQL 167). Bila yang terbuka bisnis lain, pindah dulu.
  const ids = shops.map((x) => x.id).join();
  useEffect(() => {
    const go = () => {
      const id = /^#bisnis-([0-9a-f-]{36})$/.exec(window.location.hash)?.[1];
      if (!id || id === activeId || !ids.split(",").includes(id)) return;
      const ke = path === "/bisnis/stok" ? "stok" : path === "/bisnis/produksi" ? "produksi" : path === "/bisnis/toko" ? "ulasan" : path === "/bisnis/laporan" ? "laporan" : "";
      if (!ke) return;
      window.location.replace(`/api/bisnis/pilih?id=${id}&ke=${ke}`);
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [path, activeId, ids]);
  const tabs = TABS.map((t) => (t.perm === "debt" ? { ...t, href: `${t.href}?b=${debtBook}` } : t)).filter((t) => (t.perm === "debt" ? owner && !!debtBook : owner || (t.perm !== "owner" && (t.perm === null || perms.includes(t.perm) || (t.href === "/bisnis/pesanan" && perms.includes("acc"))))));
  return (
    <>
    {(shops.length > 1 || canAdd) && (
      <div className="no-scrollbar -mx-1 mb-2 flex gap-1.5 overflow-x-auto print:hidden">
        {shops.map((x) => (
          <a key={x.id} href={`/api/bisnis/pilih?id=${x.id}`} className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold ${x.id === activeId ? "border-brand bg-brand text-white" : "border-line bg-white text-heading hover:border-brand/40"}`}>
            <Store className="h-3.5 w-3.5" /> {x.name}{!x.mine && <span className={x.id === activeId ? "text-white/70" : "text-muted"}> · operator</span>}
          </a>
        ))}
        {canAdd && (
          <Link href="/bisnis/toko?baru=1" className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-brand/40 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand/5">
            <Plus className="h-3.5 w-3.5" /> Tambah bisnis
          </Link>
        )}
      </div>
    )}
    <nav ref={nav} className="no-scrollbar -mx-1 mb-5 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1 print:hidden">
      {tabs.map((t) => {
        const active = t.href === "/bisnis" ? path === "/bisnis" : path.startsWith(t.href);
        const badge = t.href === "/bisnis/pesanan" ? newOrders : t.href === "/bisnis/stok" ? lowStock : 0;
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition ${active ? "bg-brand text-white shadow-soft" : "text-muted hover:bg-paper hover:text-heading"}`}>
            <t.icon className="h-4 w-4" /> {t.label}
            {badge > 0 && <span className={`rounded-full px-1.5 text-[11px] font-bold ${active ? "bg-white text-brand" : t.href === "/bisnis/stok" ? "bg-gold text-heading" : "bg-brand text-white"}`}>{badge}</span>}
          </Link>
        );
      })}
    </nav>
    </>
  );
}
