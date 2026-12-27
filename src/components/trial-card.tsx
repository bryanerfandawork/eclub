import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import type { Trial } from "@/lib/trial";
import { TrialButton } from "./trial-button";

/** Fitur Plus yang paling terasa bedanya, untuk dicoba selama trial. */
export const PLUS_TOUR: [string, string, string][] = [
  ["📊", "Laporan arus kas, laba rugi & neraca", "/keuangan/laporan"],
  ["💎", "Kekayaan bersih + harga emas & saham terkini", "/keuangan/kekayaan"],
  ["💡", "9 ide Peta Income khusus untuk Anda", "/income"],
  ["🧭", "Laporan lengkap Tes Gaya Diri", "/gaya-diri"],
  ["🎯", "Tambah mimpi & kebiasaan tanpa batas", "/goals/baru"],
  ["📁", "Aktivitas perusahaan/komunitas + ajak tim", "/tim"],
];

const fmt = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" });

export function TrialCard({ trial, welcome = false, coupon, showLocked = false }: { trial: Trial; welcome?: boolean; coupon?: { code: string; pct: number }; showLocked?: boolean }) {
  if (trial.state === "eligible") {
    return (
      <section className="overflow-hidden rounded-3xl bg-brand-deep p-5 text-white shadow-soft">
        <p className="text-xs font-semibold uppercase tracking-wider text-gold">🎁 Hadiah untuk member aktif</p>
        <h2 className="mt-1 text-lg font-bold">Coba semua fitur EClub Plus gratis {trial.days} hari</h2>
        <details className="mt-2">
        <summary className="cursor-pointer text-sm font-semibold text-gold">Apa saja yang terbuka?</summary>
        <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
          {PLUS_TOUR.slice(0, 6).map(([e, l]) => (
            <li key={l} className="flex gap-2">
              <span>{e}</span>
              <span className="text-white/90">{l}</span>
            </li>
          ))}
        </ul>
        </details>
        <div className="mt-4">
          <TrialButton days={trial.days} className="btn-gold w-full font-bold" />
        </div>
        <p className="mt-2 text-center text-[11px] text-white/70">Tanpa bayar, hanya sekali per akun. Setelah {trial.days} hari otomatis kembali ke paket gratis dan data Anda tetap aman.</p>
      </section>
    );
  }
  if (trial.state === "active") {
    return (
      <section className="rounded-3xl border border-gold/60 bg-gold-soft/60 p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-bold text-heading">{welcome ? "Selamat, EClub Plus sudah terbuka! 🎉" : `Trial Plus: sisa ${trial.daysLeft} hari`}</h2>
            <p className="text-xs text-muted">Berlaku sampai {fmt(trial.endsAt)}.</p>
          </div>
        </div>
        <details open={welcome} className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold text-brand">Coba fitur-fitur ini</summary>
        <div className="mt-2 grid gap-1.5">
          {PLUS_TOUR.map(([e, l, href]) => (
            <Link key={href + l} href={href} className="flex items-center gap-3 rounded-xl bg-card px-3 py-2.5 text-sm text-heading hover:ring-1 hover:ring-gold">
              <span>{e}</span>
              <span className="min-w-0 flex-1">{l}</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
            </Link>
          ))}
        </div>
        </details>
        <Link href="/beli/plus" className="btn-primary mt-3 w-full">
          Lanjutkan Plus{coupon?.code ? ` · hemat ${coupon.pct}% pakai ${coupon.code}` : ""}
        </Link>
      </section>
    );
  }
  if (trial.state === "used") {
    const since = (Date.now() - new Date(trial.endsAt).getTime()) / 864e5;
    if (since > 14) return null;
    return (
      <Link href="/beli/plus" className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft px-4 py-3 text-sm hover:brightness-95">
        <span className="text-xl">✨</span>
        <span className="min-w-0 flex-1">
          <b className="block text-heading">Trial Plus Anda sudah selesai</b>
          <span className="block text-xs text-muted">Data Anda aman. Buka lagi semua fitur Plus{coupon?.code ? `, hemat ${coupon.pct}% dengan kupon ${coupon.code}` : ""}.</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
      </Link>
    );
  }
  if (trial.state === "locked" && showLocked) {
    const ageLeft = Math.max(0, trial.ageNeed - trial.ageNow);
    const actLeft = Math.max(0, trial.activeNeed - trial.activeNow);
    return (
      <section className="card p-5">
        <p className="eyebrow">🎁 Trial Plus {trial.days} hari</p>
        <p className="mt-1 text-sm text-heading">
          Member yang aktif bisa mencoba semua fitur Plus gratis {trial.days} hari. Syaratnya: 3 langkah awal selesai dan Anda mengisi EClub di {trial.activeNeed} hari berbeda (rencana, kebiasaan, syukur, uang, atau aktivitas lain).
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-xl bg-paper p-3">
            <b className="block text-lg text-heading">{trial.setup ? "✓" : "Belum"}</b>3 langkah awal
          </div>
          <div className="rounded-xl bg-paper p-3">
            <b className="block text-lg text-heading">{Math.min(trial.activeNow, trial.activeNeed)}/{trial.activeNeed}</b>hari aktif{actLeft ? ` · kurang ${actLeft}` : " ✓"}
          </div>
          <div className="rounded-xl bg-paper p-3">
            <b className="block text-lg text-heading">{Math.min(trial.ageNow, trial.ageNeed)}/{trial.ageNeed}</b>umur akun (hari){ageLeft ? ` · kurang ${ageLeft}` : " ✓"}
          </div>
        </div>
        <Link href={trial.setup ? "/today" : "/journey"} className="btn-ghost mt-3 w-full">
          {trial.setup ? "Isi hari ini" : "Selesaikan langkah awal"} <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    );
  }
  return null;
}
