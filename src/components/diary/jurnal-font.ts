"use client";

import { useEffect, useState } from "react";
import { Caveat } from "next/font/google";
import { setFonts } from "./jurnal-render";

/** Huruf tulisan tangan untuk tulisan & stiker kata di Halaman Kreatif. */
const caveat = Caveat({ subsets: ["latin"], weight: ["700"], display: "swap" });

/** Siapkan huruf kanvas; nilai berubah sekali saat huruf selesai dimuat (untuk gambar ulang). */
export function useJurnalFonts() {
  const [ready, setReady] = useState(0);
  useEffect(() => {
    setFonts(caveat.style.fontFamily, getComputedStyle(document.body).fontFamily);
    const f = `700 40px ${caveat.style.fontFamily}`;
    document.fonts?.load(f).then(() => setReady((n) => n + 1), () => setReady((n) => n + 1));
  }, []);
  return ready;
}
