"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { reloadOnce } from "@/lib/stale-app";

const MINE = process.env.NEXT_PUBLIC_BUILD;
/** Halaman yang menyimpan kerjaan di layar (gambar, permainan, keranjang, obrolan): jangan pernah dimuat ulang sendiri. */
const KEEP = /^\/(diary|amalan|quran|bisnis|asisten|assessment|gaya-diri|jalur-rezeki|posisi|lengkapi|tantangan\/baru)/;

/**
 * EClub yang dibiarkan terbuka di HP tetap menampilkan layar lama setelah ada rilis baru. Saat aplikasi dibuka kembali
 * (dan tiap 10 menit), versinya dicek. Ada yang baru: layar dimuat ulang sendiri bila tidak ada isian yang bisa hilang,
 * selain itu tampil tombol kecil "Muat ulang".
 */
export function AppUpdate() {
  const path = usePathname();
  const [ready, setReady] = useState(false);
  const typed = useRef(false);
  const at = useRef(path);
  useEffect(() => {
    at.current = path;
    typed.current = false;
  }, [path]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !MINE) return;
    let last = Date.now();
    const onType = () => {
      typed.current = true;
    };
    const check = async (resumed: boolean) => {
      if (document.visibilityState !== "visible" || Date.now() - last < 30_000) return;
      last = Date.now();
      try {
        const res = await fetch("/api/versi", { cache: "no-store" });
        const v = res.ok ? ((await res.json()) as { v?: string }).v : null;
        if (!v || v === MINE) return;
        const safe = resumed && !typed.current && !KEEP.test(at.current) && !document.querySelector('[role="dialog"]');
        if (!safe || !reloadOnce()) setReady(true);
      } catch {}
    };
    const onShow = () => void check(true);
    const timer = setInterval(() => void check(false), 600_000);
    document.addEventListener("visibilitychange", onShow);
    document.addEventListener("input", onType, true);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
      document.removeEventListener("input", onType, true);
    };
  }, []);

  if (!ready) return null;
  return (
    <button type="button" data-no-busy onClick={() => window.location.reload()} className="fixed top-[calc(env(safe-area-inset-top)+0.75rem)] left-1/2 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-bold whitespace-nowrap text-brand-deep shadow-lift print:hidden">
      <RefreshCw className="h-4 w-4" /> EClub diperbarui. Muat ulang
    </button>
  );
}
