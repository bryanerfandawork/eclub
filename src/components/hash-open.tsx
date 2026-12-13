"use client";

import { useEffect } from "react";

/**
 * Bagian yang dilipat (<details>) otomatis terbuka bila link mengarah ke dalamnya,
 * misalnya /profile#notifikasi atau /profile#data-diri. Pasang sekali per halaman.
 */
export function HashOpen() {
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      const el = document.getElementById(id);
      const box = el?.closest("details");
      if (!el || !box) return;
      box.open = true;
      requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
