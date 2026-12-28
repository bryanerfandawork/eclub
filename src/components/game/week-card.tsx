"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import type { Week7 } from "@/lib/consistency";

const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" });

/**
 * Kartu Pekan Ini (game tahap 4): ringkasan 7 hari terakhir yang bisa dibagikan sebagai gambar
 * (WhatsApp, status, Instagram). Gratis untuk semua akun.
 */
export function WeekCard({ w, name }: { w: Week7; name: string }) {
  const [busy, setBusy] = useState(false);
  const stats = [
    { e: "✅", n: w.done, l: "rencana selesai" },
    { e: "🥗", n: w.habits, l: "kebiasaan" },
    { e: "🍎", n: w.syukur, l: "catatan syukur" },
    { e: "🥛", n: w.moneyDays, l: "hari lapor uang" },
  ];
  const share = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/kartu-pekan", { cache: "no-store" });
      if (!res.ok) throw new Error("gagal");
      const blob = await res.blob();
      const file = new File([blob], "kartu-pekan-eclub.png", { type: "image/png" });
      const text = `Pekan ini aku ${w.activeDays}/7 hari konsisten di EClub 🌱 Yuk tumbuh bareng: https://www.eclub.co.id`;
      if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch {
      /* dibatalkan pengguna atau jaringan putus: diam saja */
    }
    setBusy(false);
  };
  return (
    <section id="pekan" className="scroll-mt-24 overflow-hidden rounded-3xl bg-gradient-to-br from-[#2A1416] via-brand-deep to-brand p-5 text-white shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-widest text-gold uppercase">Kartu Pekan Ini</p>
          <p className="mt-0.5 text-lg font-extrabold">
            {name ? `${name}, ` : ""}{w.activeDays}/7 hari terisi
          </p>
          <p className="text-xs text-white/60">
            {fmt(w.from)} – {fmt(w.to)} · {w.fullDays} hari lengkap · +{w.points} poin
          </p>
        </div>
        <button type="button" onClick={share} disabled={busy} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gold px-3 py-1.5 text-xs font-bold text-brand-deep disabled:opacity-60" data-no-busy>
          <Share2 className="h-3.5 w-3.5" /> {busy ? "Menyiapkan..." : "Bagikan"}
        </button>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2 text-center">
        {stats.map((s) => (
          <div key={s.l} className="rounded-2xl bg-white/10 px-1 py-2">
            <p className="text-lg">{s.e}</p>
            <p className="text-lg font-extrabold">{s.n}</p>
            <p className="text-[10px] leading-tight text-white/70">{s.l}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
