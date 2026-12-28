"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "@/components/toast";
import { rupiah } from "@/lib/format";
import type { BirthdayGift } from "@/lib/game-server";

const left = (until: string) => {
  const ms = Math.max(0, new Date(until).getTime() - Date.now());
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return d > 0 ? `${d} hari ${h} jam` : `${h} jam ${m} menit`;
};

/** Kartu hadiah ulang tahun (Hari ini & Taman Tumbuh): ucapan, kode pribadi, harga coret, hitung mundur. */
export function BirthdayCard({ g, first, showPrices }: { g: BirthdayGift; first: string; showPrices: boolean }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  const copy = async () => {
    if (!g.code) return;
    try {
      await navigator.clipboard.writeText(g.code);
      toast("Kode tersalin. Tempel di kolom kupon saat membayar.");
    } catch {
      toast(g.code);
    }
  };
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-deep via-brand to-[#B8452F] p-5 text-white shadow-soft" aria-label="Hadiah ulang tahun">
      <span aria-hidden className="absolute -top-2 -right-2 text-6xl opacity-30">🎂</span>
      <p className="text-[11px] font-bold tracking-widest text-gold uppercase">🎉 Selamat ulang tahun</p>
      <h2 className="mt-1 text-xl font-extrabold">{first ? `Barakallah, ${first}` : "Barakallah"}! Semoga satu per satu mimpimu terwujud.</h2>
      {showPrices && g.extra > 0 && (
        <>
          <p className="mt-2 text-sm text-white/85">
            Hadiah dari EClub: diskon tambahan <b className="text-gold">{g.extra}%</b> di atas diskon {g.coupon}%, khusus paket tahunan.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-center">
            {[
              ["Plus tahunan", g.plus, "/beli/plus"],
              ["Pro AI tahunan", g.pro, "/beli/pro"],
            ].map(([label, p, href]) => {
              const price = p as BirthdayGift["plus"];
              return (
                <Link key={label as string} href={href as string} className="rounded-2xl bg-white/10 px-2 py-3 hover:bg-white/20">
                  <p className="text-xs font-semibold text-white/80">{label as string}</p>
                  <p className="text-xs text-white/60 line-through">{rupiah(price.list)}</p>
                  <p className="text-lg font-extrabold text-gold">{rupiah(price.after)}</p>
                </Link>
              );
            })}
          </div>
          {g.code && (
            <button onClick={copy} data-no-busy className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-gold bg-black/15 py-2.5 font-mono text-base font-bold tracking-wider text-gold">
              {g.code} <Copy className="h-4 w-4" />
            </button>
          )}
          <p className="mt-2 text-center text-xs text-white/75">
            Berlaku {left(g.validUntil)} lagi · pilih paket tahunan, lalu tempel kode di kolom kupon.
          </p>
        </>
      )}
    </section>
  );
}
