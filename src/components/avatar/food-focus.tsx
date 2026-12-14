"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { openQuickAdd } from "@/components/finance/quick-add";

/**
 * Tombol makanan di Taman langsung membawa ke isiannya (Ridha, 14 Des 2026): /today?isi=rencana|kebiasaan|uang
 * dan /kebiasaan?isi=syukur. Bagian yang dituju digulir ke tengah dan disorot emas; isian pertama difokuskan.
 * rencana: kalau belum ada rencana yang bisa dicentang, form "Tambah rencana" dibuka. uang: lembar Catat langsung terbuka.
 */
export function FoodFocus() {
  const isi = useSearchParams().get("isi");
  const router = useRouter();
  useEffect(() => {
    if (!isi) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(isi === "uang" ? "keuangan" : isi === "syukur" ? "isi-syukur" : isi);
      if (el) {
        if (isi === "rencana" && el.dataset.open === "1") {
          const d = el.querySelector("details");
          if (d) d.open = true;
        }
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        el.classList.add("food-focus");
        window.setTimeout(() => el.classList.remove("food-focus"), 3600);
        const input = el.querySelector<HTMLInputElement>(isi === "rencana" && el.dataset.open === "1" ? "details input[name=title]" : isi === "syukur" ? "input[name=item1]" : "__none__");
        input?.focus({ preventScroll: true });
      }
      if (isi === "uang") openQuickAdd();
      // Hapus ?isi supaya tidak terulang saat halaman dimuat ulang.
      const url = new URL(window.location.href);
      url.searchParams.delete("isi");
      router.replace(url.pathname + url.search + url.hash, { scroll: false });
    }, 350);
    return () => window.clearTimeout(t);
  }, [isi, router]);
  return null;
}
