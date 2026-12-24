"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { amalanReminder, type AmalanReminder } from "@/app/actions/amalan";

const key = (s: string) => `eclub_amalan_rem_${new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" })}_${s}`;

/** Pop-up kecil pengingat Doa & Afirmasi (pagi/sore). Sekali per sesi per hari; hilang bila sudah main. */
export function AmalanReminderPopup() {
  const path = usePathname();
  const [r, setR] = useState<AmalanReminder | null>(null);

  useEffect(() => {
    if (path.startsWith("/amalan")) return;
    const t = setTimeout(async () => {
      if (document.querySelector('[role="dialog"]')) return;
      try {
        const d = await amalanReminder();
        if (d.show && d.session && !localStorage.getItem(key(d.session))) setR(d);
      } catch {}
    }, 3500);
    return () => clearTimeout(t);
  }, [path]);

  if (!r?.show || !r.session || path.startsWith("/amalan")) return null;
  const umum = r.mode === "umum";
  const close = () => {
    try { localStorage.setItem(key(r.session!), "1"); } catch {}
    setR(null);
  };
  return (
    <div className="fixed inset-x-3 bottom-24 z-[55] mx-auto max-w-sm rounded-3xl border border-line bg-white p-4 shadow-2xl print:hidden lg:bottom-6 lg:left-auto lg:right-6 lg:mx-0" role="status" data-popup>
      <button type="button" onClick={close} aria-label="Tutup" className="absolute top-2.5 right-2.5 grid h-8 w-8 place-items-center rounded-full bg-paper text-heading">
        <X className="h-4 w-4" />
      </button>
      <p className="pr-8 text-sm font-bold text-heading">{r.session === "pagi" ? "☀️ Pagi" : "🌇 Sore"}: waktunya {umum ? "afirmasi" : "doa & afirmasi"}</p>
      <p className="mt-1 text-sm text-muted">
        {umum ? "Ucapkan beberapa kalimat positif. Cuma 2 menit, Teman Tumbuh ikut bermain." : "Ucapkan dzikir, doa, atau afirmasi. Cuma 2 menit, Teman Tumbuh ikut bermain."}
      </p>
      <div className="mt-3 flex gap-2">
        <Link href="/amalan" onClick={close} className="flex-1 rounded-full bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white">Main sekarang</Link>
        <button type="button" onClick={close} className="rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-heading">Nanti</button>
      </div>
    </div>
  );
}
