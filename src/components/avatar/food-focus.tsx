"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { openPanelOf } from "@/components/today/day-tiles";
import { openQuickAdd, openQuickAddDrafts } from "@/components/finance/quick-add";
import { parseMany } from "@/lib/fin-parse";
import type { Book } from "@/lib/finance";
import type { Pocket } from "@/lib/pockets";

/**
 * Tombol makanan di Taman langsung membawa ke isiannya (Ridha, 14 Des 2026): /today?isi=rencana|kebiasaan|uang
 * dan /kebiasaan?isi=syukur. Bagian yang dituju digulir ke tengah dan disorot emas; isian pertama difokuskan.
 * rencana: kalau belum ada rencana yang bisa dicentang, form "Tambah rencana" dibuka. uang: lembar Catat langsung terbuka.
 * &catat=<teks> (dari Cerita ke Tumbu): teks uang dibaca jadi baris transaksi, tinggal dicek lalu Simpan semua.
 */
export function FoodFocus({ pockets = [], books = [] }: { pockets?: Pocket[]; books?: Book[] }) {
  const sp = useSearchParams();
  const isi = sp.get("isi");
  const catat = sp.get("catat");
  const router = useRouter();
  useEffect(() => {
    if (!isi) return;
    const target = isi === "uang" ? "keuangan" : isi === "syukur" ? "isi-syukur" : isi;
    let t = 0;
    let tries = 0;
    const go = () => {
      const el = document.getElementById(target);
      // Halaman tampil bertahap: tunggu bagiannya muncul (paling lama 6 detik). Lembar Catat tidak perlu menunggu.
      if (!el && isi !== "uang" && tries++ < 60) {
        t = window.setTimeout(go, 100);
        return;
      }
      // Di Hari ini bagiannya ada di balik 4 tombol: buka tombolnya, lalu tunggu isinya tampil.
      if (el && !el.getClientRects().length && tries++ < 60) {
        openPanelOf(el);
        t = window.setTimeout(go, 60);
        return;
      }
      if (el) {
        if (isi === "rencana" && el.dataset.open === "1") {
          const d = el.querySelector<HTMLDetailsElement>("details[data-add]");
          if (d) d.open = true;
        }
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        el.classList.add("food-focus");
        window.setTimeout(() => el.classList.remove("food-focus"), 3600);
        const input = el.querySelector<HTMLInputElement>(isi === "rencana" && el.dataset.open === "1" ? "details[data-add] input[name=title]" : isi === "syukur" ? "input[name=item1]" : "__none__");
        input?.focus({ preventScroll: true });
      }
      if (isi === "uang") {
        const drafts = catat ? parseMany(catat.slice(0, 300), pockets, books) : [];
        if (drafts.length) openQuickAddDrafts(drafts, catat ?? undefined);
        else openQuickAdd(catat ? { note: catat.slice(0, 120) } : {});
      }
      // Hapus ?isi supaya tidak terulang saat halaman dimuat ulang.
      const url = new URL(window.location.href);
      url.searchParams.delete("isi");
      url.searchParams.delete("catat");
      router.replace(url.pathname + url.search + url.hash, { scroll: false });
    };
    t = window.setTimeout(go, 350);
    return () => window.clearTimeout(t);
    // pockets/books hanya dibaca sekali saat datang dari tombol.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isi, router]);
  return null;
}
