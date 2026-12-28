"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, Crown, Sparkles } from "lucide-react";
import { markTierSeen, nextTierMoment } from "@/app/actions/tier";
import { TIER_LOOK, type AppTier, type TierMoment } from "@/lib/tier-theme";
import { BackLayer } from "@/lib/back-layer";

/** Pasang nuansa warna di <html> juga, untuk jendela yang digambar di luar AppShell. Dilepas saat keluar dari aplikasi. */
export function TierTheme({ tier }: { tier: AppTier }) {
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.tier = tier;
    return () => {
      delete el.dataset.tier;
    };
  }, [tier]);
  return null;
}

/** Tanda paket kecil di logo header HP. */
export function TierTag({ tier, className = "" }: { tier: AppTier; className?: string }) {
  if (tier === "free") return null;
  const Icon = tier === "pro" ? Sparkles : Crown;
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full bg-gold px-1.5 py-px text-[9px] leading-[13px] font-extrabold tracking-wide whitespace-nowrap text-brand-deep ${className}`}>
      <Icon className="h-2.5 w-2.5" strokeWidth={2.6} aria-hidden /> {TIER_LOOK[tier].tag}
    </span>
  );
}

type Perk = [emoji: string, title: string, desc: string, href: string];
const PLUS_NEW: Perk[] = [
  ["📁", "Aktivitas bersama tim", "Bagi tugas, pantau progres, laporan jadi sendiri", "/tim"],
  ["📊", "Laporan keuangan lengkap", "Arus kas, laba rugi, dan kekayaan bersih", "/keuangan/laporan"],
  ["🏪", "Bisnisku", "Kasir, stok, dan toko online", "/bisnis"],
  ["🎯", "Lebih banyak mimpi", "Tulis mimpi berikutnya, lengkap dengan langkahnya", "/goals/baru"],
];
const PRO_NEW: Perk[] = [
  ["💬", "Teman Cerita", "Asisten AI yang kenal mimpi dan kondisi Anda", "/asisten"],
  ["🧾", "Foto nota", "Foto struk, tiap barang tercatat sendiri", "/keuangan"],
  ["📲", "Asisten WhatsApp", "Catat uang dan rencana cukup lewat WA", "/panduan-wa"],
  ["📈", "Rapor Mingguan AI", "Tiga saran dari perjalanan Anda seminggu", "/evaluasi"],
];

const CONFETTI = ["#d9b36a", "#ffffff", "#f0d9a8", "#e8a39a"];

/** Layar selamat. Warnanya memakai paket yang baru, jadi perubahannya langsung terasa. */
export function TierWelcome({ m, first, onClose }: { m: TierMoment; first: string; onClose: () => void }) {
  const tier: AppTier = m.step === "pro" ? "pro" : "plus";
  const look = TIER_LOOK[tier];
  const beforeTier: AppTier = m.from === "free" ? "free" : "plus";
  const before = TIER_LOOK[beforeTier];
  const perks = tier === "pro" && m.ai ? PRO_NEW : PLUS_NEW;
  const Icon = tier === "pro" ? Sparkles : Crown;
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div data-tier={tier} data-popup role="dialog" aria-modal="true" aria-label={`Selamat datang di ${look.name}`} className="tier-in fixed inset-0 z-[95] overflow-y-auto overscroll-contain bg-gradient-to-b from-brand-deep via-brand to-brand-deep text-white print:hidden">
      <BackLayer onBack={onClose} />
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
        <div className="absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-gold/25 blur-3xl" />
        {Array.from({ length: 26 }, (_, i) => (
          <span key={i} className="tier-confetti absolute top-0 block rounded-[2px]" style={{ left: `${(i * 37) % 100}%`, width: 6 + (i % 3) * 2, height: 10 + (i % 4) * 2, background: CONFETTI[i % CONFETTI.length], animationDelay: `${(i % 9) * 0.18}s` }} />
        ))}
      </div>
      <div className="relative mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-6 py-6 text-center">
        <span className="tier-pop mx-auto grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gold text-brand-deep shadow-lift ring-8 ring-gold/20">
          <Icon className="h-8 w-8" strokeWidth={2} />
        </span>
        <p className="mt-4 text-sm font-semibold text-gold">Selamat{first ? `, ${first}` : ""}! 🎉</p>
        <h2 className="mt-1 text-[28px] leading-tight font-extrabold text-balance">
          {m.step === "trial" ? "EClub Plus terbuka untuk Anda" : `Anda sekarang member ${look.name}`}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-white/85">
          {m.step === "trial"
            ? `Gratis${m.until ? ` sampai ${m.until}` : ""}. Setelah itu kembali ke Gratis sendiri, tanpa tagihan. Data Anda tetap aman.`
            : `${m.until ? `Aktif sampai ${m.until}. ` : ""}Terima kasih sudah bertumbuh bersama EClub.`}
        </p>

        <div className="mt-4 flex items-center justify-center gap-3" aria-label={`Dari ${before.name} ke ${look.name}`}>
          <span data-tier={beforeTier} className="rounded-full border border-white/30 bg-brand px-3 py-1 text-xs font-bold text-white/90">{m.from === "trial" ? "TRIAL PLUS" : before.tag}</span>
          <ArrowRight className="h-4 w-4 text-gold" aria-hidden />
          <span className="rounded-full bg-gold px-3.5 py-1.5 text-sm font-extrabold text-brand-deep">{look.tag}</span>
        </div>
        <p className="mt-2 text-xs text-white/70">Warna aplikasi Anda sekarang {look.color}.</p>

        <p className="mt-4 text-left text-sm font-bold">{tier === "pro" && m.from === "free" ? "Semua fitur Plus terbuka, ditambah:" : "Yang bisa Anda pakai sekarang:"}</p>
        <div className="mt-2 grid gap-2 text-left">
          {perks.map(([e, t, d, href]) => (
            <Link key={href} href={href} onClick={onClose} className="flex items-center gap-3 rounded-2xl bg-white/10 px-3.5 py-2.5 transition hover:bg-white/15 active:scale-[0.99]">
              <span className="text-xl" aria-hidden>{e}</span>
              <span className="min-w-0 flex-1">
                <b className="block text-sm">{t}</b>
                <span className="block text-xs text-white/75">{d}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-gold" aria-hidden />
            </Link>
          ))}
        </div>
        <button ref={btn} type="button" data-no-busy onClick={onClose} className="btn-gold mt-4 w-full py-3.5 text-base outline-none">
          Mulai pakai {look.name}
        </button>
      </div>
    </div>
  );
}

const LS = "eclub_tier_seen";

/**
 * Pengawas naik paket. `mark` berubah saat tingkat atau tanggal aktif berubah; server hanya ditanya saat itu.
 * Berlaku untuk semua jalan: trial, bayar sendiri, maupun diberi admin.
 */
export function TierWatcher({ mark, first }: { mark: string; first: string }) {
  const path = usePathname();
  const [m, setM] = useState<TierMoment | null>(null);
  const asked = useRef("");
  useEffect(() => {
    let old: string | null = null;
    try {
      old = localStorage.getItem(LS);
    } catch {}
    if (old === mark || asked.current === mark) return;
    asked.current = mark;
    nextTierMoment()
      .then((r) => {
        if (r.moment) setM(r.moment);
        else if (r.ok) save(mark);
        else asked.current = "";
      })
      .catch(() => {
        asked.current = ""; // koneksi putus: dicoba lagi di halaman berikutnya
      });
  }, [mark, path]);
  const close = useCallback(() => {
    setM(null);
    markTierSeen()
      .then((ok) => ok && save(mark))
      .catch(() => {});
  }, [mark]);
  return m ? <TierWelcome m={m} first={first} onClose={close} /> : null;
}

function save(mark: string) {
  try {
    localStorage.setItem(LS, mark);
  } catch {}
}
