"use client";

import { useEffect } from "react";

/**
 * Link ke satu bagian halaman, misalnya /profile#notifikasi atau /today#acc. Pasang sekali per halaman.
 * - Bagian yang dilipat (<details>) otomatis terbuka.
 * - Halaman tampil bertahap: bila bagiannya belum dimuat, ditunggu sampai muncul (paling lama 10 detik) lalu digulir ke sana.
 *   Berhenti menunggu begitu member menggulir sendiri.
 */
export function HashOpen() {
  useEffect(() => {
    let stop = () => {};
    const open = () => {
      stop();
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      let late = false;
      const go = () => {
        const el = document.getElementById(id);
        if (!el) return false;
        const box = el.closest("details");
        if (box) box.open = true;
        if (box || late) requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
        return true;
      };
      if (go()) return;
      late = true;
      const t = setInterval(() => go() && stop(), 80);
      const end = setTimeout(() => stop(), 10_000);
      const cancel = () => stop();
      stop = () => {
        clearInterval(t);
        clearTimeout(end);
        window.removeEventListener("wheel", cancel);
        window.removeEventListener("touchmove", cancel);
      };
      window.addEventListener("wheel", cancel, { passive: true });
      window.addEventListener("touchmove", cancel, { passive: true });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => {
      stop();
      window.removeEventListener("hashchange", open);
    };
  }, []);
  return null;
}
