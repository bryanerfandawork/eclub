"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

const EVERY_MS = 5 * 60_000;
/** Halaman satu hal saja. Membukanya = kabar tentang hal itu sudah dibaca. Halaman umum (/today, /tim) tidak boleh masuk sini. */
const DETAIL = /^\/(tim\/[0-9a-f-]{36}\/(tugas|rapat)\/[0-9a-f-]{36}|tim\/acara\/[0-9a-f-]{36}|pengingat\/[0-9a-f-]{36}|bisnis\/pesanan\/[0-9a-f-]{36}|goals\/[0-9a-f-]{36})$/;

/**
 * Menjaga angka lonceng sesuai keadaan: kabar yang pekerjaannya sudah beres (di mana pun, oleh siapa pun) berhenti menyala.
 * Yang sudah dibuka tapi belum selesai menyala lagi besoknya (SQL 172).
 * Jalan saat aplikasi dibuka, kembali ke aplikasi, dan pindah halaman; paling sering 5 menit sekali, kecuali membuka halaman rinci.
 */
export function NoticeSync({ unread }: { unread: number }) {
  const path = usePathname();
  const router = useRouter();
  const now = useRef(unread);
  const last = useRef(0);
  const day = useRef("");
  useEffect(() => {
    now.current = unread;
  }, [unread]);

  useEffect(() => {
    let timer = 0;
    const plan = () => {
      const page = DETAIL.test(path) ? path : null;
      // Angkanya 0: cukup dicek sekali sehari, karena yang dibuka kemarin tapi belum selesai menyala lagi.
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
      if (document.hidden || (!now.current && day.current === today) || (!page && Date.now() - last.current < EVERY_MS)) return;
      window.clearTimeout(timer);
      // Halamannya tampil dulu, baru loncengnya dirapikan.
      timer = window.setTimeout(async () => {
        last.current = Date.now();
        day.current = today;
        try {
          const res = await fetch("/api/pemberitahuan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: page }) });
          const n = ((await res.json()) as { unread: number | null }).unread;
          if (n !== null && n !== now.current) router.refresh();
        } catch {}
      }, 1200);
    };
    plan();
    document.addEventListener("visibilitychange", plan);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", plan);
    };
  }, [path, router]);
  return null;
}
