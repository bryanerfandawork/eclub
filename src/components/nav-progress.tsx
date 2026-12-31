"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Garis progres tipis di atas layar begitu link diklik, supaya aplikasi terasa langsung merespons. */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [active, setActive] = useState(false);

  useEffect(() => {
    setActive(false);
  }, [pathname, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      setActive(true);
    };
    // Form yang sedang dikirim (lihat form-busy.tsx) juga menyalakan garis progres.
    const onBusy = () => setActive(true);
    const onIdle = () => setActive(false);
    document.addEventListener("click", onClick, true);
    window.addEventListener("eclub:busy", onBusy);
    window.addEventListener("eclub:idle", onIdle);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("eclub:busy", onBusy);
      window.removeEventListener("eclub:idle", onIdle);
    };
  }, []);

  // Halaman tujuan kadang sudah selesai diunduh tapi React tidak menampilkannya sampai ada pembaruan lain, bisa 1 sampai 3 detik
  // (terukur 31 Des 2026 saat pindah tab di /tim/[id]). Pembaruan kecil sesudah tiap ketukan membuatnya langsung tampil.
  const [, beat] = useState(0);
  useEffect(() => {
    let t: ReturnType<typeof setInterval> | undefined;
    const onTap = () => {
      clearInterval(t);
      let n = 0;
      t = setInterval(() => (++n > 40 ? clearInterval(t) : beat((x) => x + 1)), 200);
    };
    document.addEventListener("click", onTap, true);
    return () => {
      clearInterval(t);
      document.removeEventListener("click", onTap, true);
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setActive(false), 20000); // pengaman bila navigasi dibatalkan
    return () => clearTimeout(t);
  }, [active]);

  return (
    <div className={`pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] transition-opacity duration-300 print:hidden ${active ? "opacity-100" : "opacity-0"}`}>
      <div className={`h-full bg-gradient-to-r from-brand via-gold to-brand ${active ? "animate-[navbar_1.6s_ease-out_forwards]" : "w-0"}`} />
    </div>
  );
}
