"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { REST_HREF, nightNow, readWoke, remindDue, writeWoke } from "@/lib/rest";

/**
 * Pengingat lembut sesudah Teman Tumbuh dibangunkan: tiap 30 menit, paling banyak 3 kali semalam (lib/rest.ts).
 * Hanya untuk yang malam itu sudah memilih istirahat, jadi yang memang bekerja malam tidak diganggu.
 */
export function RestReminder({ first = "" }: { first?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const look = () => {
      if (document.hidden) return;
      const n = nightNow();
      const w = n ? readWoke(n.night) : null;
      if (!w) return setShow(false);
      if (!remindDue(w, Date.now())) return;
      writeWoke({ ...w, at: Date.now(), n: w.n + 1 });
      setShow(true);
    };
    look();
    const id = window.setInterval(look, 60_000);
    document.addEventListener("visibilitychange", look);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", look);
    };
  }, []);
  if (!show) return null;
  return (
    <div role="status" className="reveal-in fixed inset-x-3 bottom-24 z-[54] mx-auto max-w-sm rounded-3xl bg-brand-deep p-4 text-white shadow-2xl lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0 print:hidden">
      <p className="text-sm font-bold">🌙 Sudah larut{first ? `, ${first}` : ""}</p>
      <p className="mt-0.5 text-sm text-white/80">Istirahat dulu, yuk. Sisanya aman sampai besok.</p>
      <div className="mt-3 flex gap-2">
        <Link href={REST_HREF} onClick={() => setShow(false)} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-gold px-4 text-sm font-bold text-brand-deep">Istirahat</Link>
        <button type="button" data-no-busy onClick={() => setShow(false)} className="min-h-11 flex-1 rounded-full bg-white/10 px-4 text-sm font-semibold">Sebentar lagi</button>
      </div>
    </div>
  );
}
