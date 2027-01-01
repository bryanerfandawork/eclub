"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

type Key = "linimasa" | "kelola" | "diskusi";
const HREF: Record<Key, string> = { linimasa: "/tim/linimasa", kelola: "/tim", diskusi: "/komunitas" };
const ORDER: Key[] = ["linimasa", "kelola", "diskusi"];

/** Tab atas menu Aktivitas: Linimasa (momen teman), Kelola (aktivitas, tim, acara), Diskusi (ruang member, pindahan dari Taman 1 Jan 2027). */
export function AktivitasTabs({ active, badge = 0 }: { active: Key; badge?: number }) {
  const router = useRouter();
  // Geser jari ke kiri = tab berikutnya; geser ke kanan = tab sebelumnya.
  useEffect(() => {
    let x0 = 0, y0 = 0, skip = true;
    const down = (e: TouchEvent) => {
      const t = e.touches[0];
      x0 = t.clientX; y0 = t.clientY;
      let el = e.target as HTMLElement | null;
      // Baris yang bisa digeser untuk dihapus (SwipeRow) memakai geserannya sendiri.
      skip = !!el?.closest?.("[data-swipe-row]");
      if (skip) return;
      while (el && el !== document.body) {
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable || (el.scrollWidth > el.clientWidth + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowX))) { skip = true; break; }
        el = el.parentElement;
      }
    };
    const up = (e: TouchEvent) => {
      if (skip) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      const to = ORDER[ORDER.indexOf(active) + (dx < 0 ? 1 : -1)];
      if (to) router.push(HREF[to]);
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchend", up, { passive: true });
    return () => { document.removeEventListener("touchstart", down); document.removeEventListener("touchend", up); };
  }, [active, router]);
  const tab = (key: Key, label: string, n = 0) => (
    <Link
      href={HREF[key]}
      aria-current={active === key ? "page" : undefined}
      className={`relative flex-1 rounded-xl px-2 py-2 text-center text-sm font-bold transition ${active === key ? "bg-brand text-white shadow-sm" : "text-muted hover:text-heading"}`}
    >
      {label}
      {n > 0 && <span className="ml-1.5 rounded-full bg-gold px-1.5 text-[11px] text-heading">{n}</span>}
    </Link>
  );
  return (
    <div className="mb-5 flex gap-1 rounded-2xl border border-line bg-white p-1">
      {tab("linimasa", "Linimasa", badge)}
      {tab("kelola", "Kelola")}
      {tab("diskusi", "Diskusi")}
    </div>
  );
}
