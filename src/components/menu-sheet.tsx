"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Crown, HelpCircle, LayoutGrid, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import type { NavItem } from "./nav-config";
import { BackLayer } from "@/lib/back-layer";

/**
 * Akses menu ramah jempol (Ridha, 11 Des 2026):
 * - MenuStrip: bar mini di paling atas Hari ini & Home (HP/tablet). Berisi 4 menu yang paling sering dibuka
 *   (dipelajari otomatis dari kebiasaan, disimpan di HP: localStorage eclub_menu_use) + tombol "Semua menu".
 * - MenuSheet: daftar semua menu yang naik dari bawah layar (bottom sheet), dengan kolom cari.
 *   Tombol "Menu" di header membuka sheet yang sama, jadi hanya ada SATU daftar menu.
 * Isi menu tetap dari nav-config.ts (Gratis = Tampilan Sederhana, Plus = lengkap).
 */

export type MenuGroup = { section: string; items: NavItem[] };

const USE_KEY = "eclub_menu_use";
export const MENU_EVENT = "eclub:menu";

/** Tampil di strip kalau belum ada riwayat. */
const DEFAULTS = ["/goals", "/keuangan", "/tim/acara", "/journey", "/learn", "/posisi", "/komunitas"];

export function openMenu() {
  window.dispatchEvent(new Event(MENU_EVENT));
}

export function readUse(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(USE_KEY) || "{}") ?? {};
  } catch {
    return {};
  }
}

function matches(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

/** Item paling cocok (href terpanjang) untuk halaman ini. */
function itemFor(pathname: string, all: NavItem[]) {
  return all.filter((i) => matches(pathname, i.href)).sort((a, b) => b.href.length - a.href.length)[0];
}

function useFavorites(all: NavItem[], exclude: string[], count: number) {
  const [use, setUse] = useState<Record<string, number>>({});
  useEffect(() => setUse(readUse()), []);
  return useMemo(() => {
    const pool = all.filter((i) => !i.soon && !exclude.includes(i.href));
    const used = pool.filter((i) => use[i.href]).sort((a, b) => use[b.href] - use[a.href]);
    const rest = DEFAULTS.map((h) => pool.find((i) => i.href === h)).filter(Boolean) as NavItem[];
    const out: NavItem[] = [];
    for (const i of [...used, ...rest, ...pool]) {
      if (!out.some((o) => o.href === i.href)) out.push(i);
      if (out.length >= count) break;
    }
    return out;
  }, [all, exclude, use, count]);
}

/** Catat menu yang dibuka (untuk "Sering dipakai"). Dipasang sekali di AppShell. */
export function MenuUsageTracker({ all }: { all: NavItem[] }) {
  const pathname = usePathname();
  const ref = useRef(all);
  ref.current = all;
  useEffect(() => {
    const it = itemFor(pathname, ref.current);
    if (!it) return;
    const use = readUse();
    use[it.href] = (use[it.href] ?? 0) + 1;
    try {
      localStorage.setItem(USE_KEY, JSON.stringify(use));
    } catch {}
  }, [pathname]);
  return null;
}

export function MenuStrip({ groups, exclude }: { groups: MenuGroup[]; exclude: string[] }) {
  const all = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const favs = useFavorites(all, exclude, 4);
  const total = all.filter((i) => !i.soon).length;
  return (
    <div className="mx-auto mb-4 max-w-2xl lg:hidden print:hidden" aria-label="Menu cepat">
      <div className="flex items-stretch gap-1.5 rounded-2xl border border-line bg-white p-1.5 shadow-soft">
        {favs.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              data-tour={item.href}
              className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-center transition active:scale-95 active:bg-paper"
            >
              <Icon className="h-5 w-5 text-brand" strokeWidth={1.8} />
              <span className="line-clamp-2 w-full text-[10px] leading-tight font-semibold text-heading">{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          data-tour="menu-strip"
          onClick={openMenu}
          className="flex flex-1 flex-col items-center gap-1 rounded-xl bg-brand-deep px-1 py-2 text-center text-white transition active:scale-95"
          aria-label="Buka semua menu"
        >
          <LayoutGrid className="h-5 w-5 text-gold" strokeWidth={2} />
          <span className="text-[10px] leading-tight font-semibold">Semua ({total})</span>
        </button>
      </div>
    </div>
  );
}

export function MenuSheet({
  groups,
  exclude,
  lite,
  showSub = false,
  showUpgrade,
  showPro,
  admin,
  ai,
}: {
  groups: MenuGroup[];
  exclude: string[];
  lite: boolean;
  showSub?: boolean;
  showUpgrade: boolean;
  showPro: boolean;
  admin: boolean;
  ai: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const startY = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);
  const all = useMemo(() => groups.flatMap((g) => g.items.filter((i) => !i.soon)), [groups]);
  const favs = useFavorites(all, exclude, 6);

  useEffect(() => {
    const on = () => {
      setQ("");
      setDrag(0);
      setOpen(true);
    };
    window.addEventListener(MENU_EVENT, on);
    return () => window.removeEventListener(MENU_EVENT, on);
  }, []);
  // Tutup saat pindah halaman.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  const term = q.trim().toLowerCase();
  const found = term
    ? groups
        .map((g) => ({
          ...g,
          items: g.items.filter((i) => !i.soon && `${i.label} ${i.sub ?? ""} ${i.old ?? ""} ${g.section}`.toLowerCase().includes(term)),
        }))
        .filter((g) => g.items.length)
    : groups;

  const tile = (item: NavItem) => {
    const Icon = item.icon;
    const active = matches(pathname, item.href);
    return (
      <Link
        key={item.label}
        href={item.href}
        onClick={() => setOpen(false)}
        className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition active:scale-95 ${active ? "border-brand bg-brand text-white" : "border-line bg-white"}`}
      >
        <Icon className={`h-6 w-6 ${active ? "text-gold" : "text-brand"}`} strokeWidth={1.8} />
        <span className={`text-[11px] leading-tight font-semibold ${active ? "text-white" : "text-heading"}`}>{item.label}</span>
        {item.sub && <span className={`-mt-1 text-[10px] leading-tight ${active ? "text-white/80" : "text-muted"}`}>{item.sub}</span>}
      </Link>
    );
  };

  return (
    <div className="fixed inset-0 z-50 lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Semua menu">
      <BackLayer onBack={() => setOpen(false)} />
      <button type="button" className="absolute inset-0 bg-heading/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} aria-label="Tutup menu" />
      <div
        className="pb-safe absolute inset-x-0 bottom-0 flex h-[85dvh] flex-col rounded-t-[28px] bg-paper shadow-lift"
        style={{ transform: drag ? `translateY(${drag}px)` : undefined, animation: "eclub-sheet-up .22s ease-out" }}
      >
        <style>{`@keyframes eclub-sheet-up{from{transform:translateY(40%);opacity:.4}to{transform:none;opacity:1}}`}</style>
        {/* Pegangan: geser ke bawah untuk menutup */}
        <div
          className="shrink-0 touch-none px-5 pt-2.5"
          onTouchStart={(e) => (startY.current = e.touches[0].clientY)}
          onTouchMove={(e) => startY.current !== null && setDrag(Math.max(0, e.touches[0].clientY - startY.current))}
          onTouchEnd={() => {
            if (drag > 90) setOpen(false);
            setDrag(0);
            startY.current = null;
          }}
        >
          <div className="mx-auto h-1.5 w-11 rounded-full bg-line" />
          <div className="mt-3 flex items-center justify-between">
            <p className="text-base font-bold text-heading">Semua menu</p>
            <button type="button" onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-full bg-white text-heading shadow-soft" aria-label="Tutup menu">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-3 pb-6">
          {lite && !term && (
            <Link href="/fitur-plus" onClick={() => setOpen(false)} className="mb-4 flex items-center gap-3 rounded-2xl bg-brand-deep p-3.5 text-white shadow-soft">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold text-heading">
                <Sparkles className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-sm">Lihat fitur Plus</b>
                <span className="block text-xs text-white/75">Aktivitas tim, Bisnisku, laporan keuangan lengkap, dan lainnya</span>
              </span>
            </Link>
          )}
          {!term && favs.length > 0 && (
            <div className="mb-5">
              <p className="eyebrow mb-2">Sering dipakai</p>
              <div className="grid grid-cols-3 gap-2">{favs.map(tile)}</div>
            </div>
          )}
          {found.map((g) => (
            <div key={g.section} className="mb-5">
              <p className="eyebrow mb-2">{g.section}</p>
              <div className="grid grid-cols-3 gap-2">{g.items.filter((i) => !i.soon).map(tile)}</div>
            </div>
          ))}
          {term && !found.length && (
            <div className="rounded-2xl border border-line bg-white p-4 text-center text-sm text-muted">
              Menu &quot;{q}&quot; tidak ditemukan.
              <Link href="/pusat-informasi" onClick={() => setOpen(false)} className="mt-2 block font-semibold text-brand">
                Tanya Salsa di Pusat Informasi →
              </Link>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <Link href="/pusat-informasi" onClick={() => setOpen(false)} className="btn-ghost">
              <HelpCircle className="h-4 w-4" /> Pusat Informasi
            </Link>
            {showSub && (
              <Link href="/paket" onClick={() => setOpen(false)} className="btn-ghost">
                <Crown className="h-4 w-4 text-gold" /> Langganan saya
              </Link>
            )}
            {showUpgrade && (
              <Link href="/paket" onClick={() => setOpen(false)} className="btn-gold">
                <Crown className="h-4 w-4" /> {ai ? "Upgrade paket" : "Upgrade ke Plus"}
              </Link>
            )}
            {showPro && (
              <Link href="/beli/pro" onClick={() => setOpen(false)} className="btn-gold">
                <Sparkles className="h-4 w-4" /> Naik ke Pro AI
              </Link>
            )}
            {admin && (
              <Link href="/admin" onClick={() => setOpen(false)} className="btn-ghost">
                <ShieldCheck className="h-4 w-4" /> Panel Admin
              </Link>
            )}
          </div>
        </div>
        {/* Kolom cari di bawah: paling dekat dengan jempol */}
        <div className="shrink-0 border-t border-line/70 bg-paper px-5 pt-3 pb-4">
          <label className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 focus-within:border-brand">
            <Search className="h-4 w-4 text-muted" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari menu, misal: kasir, tagihan, syukur"
              className="w-full bg-transparent text-sm outline-none"
              aria-label="Cari menu"
            />
            {q && (
              <button type="button" onClick={() => setQ("")} aria-label="Hapus pencarian">
                <X className="h-4 w-4 text-muted" />
              </button>
            )}
          </label>
        </div>
      </div>
    </div>
  );
}
