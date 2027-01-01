"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { openPanelOf } from "@/components/today/day-tiles";

const FIND_MS = 10_000;
const SETTLE_MS = 1200;

/**
 * Link ke satu bagian halaman, misalnya /profile#notifikasi atau /tim/x/tugas/y#waktu, untuk SEMUA halaman aplikasi.
 * Dipasang sekali di AppShell, jangan dipasang lagi per halaman.
 * Next.js hanya mencari bagiannya sekali, saat kerangka abu-abu masih tampil, jadi tanpa ini layar berhenti di paling atas.
 * - Halaman tampil bertahap: bagiannya ditunggu sampai muncul (paling lama 10 detik), lalu digulir ke sana.
 *   Posisinya dijaga sebentar selama isi di atasnya masih dimuat.
 * - Bagian yang dilipat (<details>) otomatis terbuka.
 * - Bagian di balik 4 tombol Hari ini (data-panel) otomatis dibuka tombolnya.
 * - Berhenti begitu member menyentuh, menggulir, atau mengetik.
 * - Komponen yang mengurus # sendiri (tab, kartu yang dibalik) memakai data-hash-self dan mendengarkan "hashchange".
 */
export function HashOpen() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const stop = useRef<() => void>(() => {});
  const last = useRef("");

  const open = useRef((clicked: boolean) => {
    stop.current();
    let id = "";
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {}
    if (!id) return;
    const started = Date.now();
    let found = 0;
    let top = 0;
    const tick = () => {
      const el = document.getElementById(id);
      if (!el) {
        if (Date.now() - started > FIND_MS) stop.current();
        return;
      }
      if (el.closest("[data-hash-self]")) return stop.current();
      if (!found) openPanelOf(el);
      if (!found) for (let d = el.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
      // Tombolnya baru saja dibuka: tunggu isinya tampil dulu.
      if (!el.getClientRects().length && Date.now() - started < FIND_MS) return;
      const at = el.getBoundingClientRect().top;
      // Sudah terlihat di layar saat diketuk: jangan membuat halaman melompat.
      if (!found && clicked && at >= 0 && at < window.innerHeight / 2) return stop.current();
      if (!found || Math.abs(at - top) > 4) {
        found = Date.now();
        el.scrollIntoView({ block: "start", behavior: "instant" });
        top = el.getBoundingClientRect().top;
      } else if (Date.now() - found > SETTLE_MS) stop.current();
    };
    const timer = setInterval(tick, 80);
    const cancel = () => stop.current();
    const on = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    stop.current = () => {
      clearInterval(timer);
      on.forEach((e) => window.removeEventListener(e, cancel));
      stop.current = () => {};
    };
    on.forEach((e) => window.addEventListener(e, cancel, { passive: true }));
    tick();
  });

  // Pindah halaman, atau alamatnya berganti ke bagian lain.
  useEffect(() => {
    const now = path + window.location.hash;
    if (now === last.current) return;
    last.current = now;
    open.current(false);
  }, [path, search]);

  // Link ke bagian lain di halaman yang sama: Next.js mengganti alamat tanpa kejadian "hashchange", jadi dikabarkan di sini.
  useEffect(() => {
    let wait: ReturnType<typeof setInterval> | undefined;
    const onHash = () => {
      last.current = window.location.pathname + window.location.hash;
      open.current(true);
    };
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href*='#']") : null;
      if (!a || a.target === "_blank" || e.metaKey || e.ctrlKey || a.origin !== window.location.origin || a.pathname !== window.location.pathname || a.hash.length < 2) return;
      const hash = a.hash;
      const until = Date.now() + 3000;
      clearInterval(wait);
      // Tunggu alamatnya benar-benar berganti dulu.
      wait = setInterval(() => {
        if (window.location.hash === hash) window.dispatchEvent(new Event("hashchange"));
        else if (Date.now() < until) return;
        clearInterval(wait);
      }, 60);
    };
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    return () => {
      clearInterval(wait);
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
      stop.current();
    };
  }, []);
  return null;
}
