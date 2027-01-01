"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { BackLayer } from "@/lib/back-layer";
import { cheerToast, toast } from "@/components/toast";
import type { ReviewData } from "@/lib/week";
import { dowOf } from "@/lib/week";
import { ReviewForm } from "./review-form";

const LS = "eclub_week_review";

/**
 * Pop-up evaluasi di Hari ini. Hari Minggu terbuka sendiri satu kali, hanya bila tidak ada pop-up lain.
 * Setelah ditutup, tombolnya tetap ada di kartu sampai hari Selasa.
 */
export function ReviewSheet({ d }: { d: ReviewData }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (dowOf(d.today) !== 6) return;
    const t = setTimeout(() => {
      try {
        if (localStorage.getItem(LS) === d.week || document.querySelector('[role="dialog"]')) return;
        localStorage.setItem(LS, d.week);
        setOpen(true);
      } catch {}
    }, 1500);
    return () => clearTimeout(t);
  }, [d.today, d.week]);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" data-no-busy onClick={() => setOpen(true)} className="flex w-full items-center gap-3 py-3 text-left text-sm">
        <span className="text-xl">📋</span>
        <span className="min-w-0 flex-1">
          <b className="block text-heading">Rapor Mingguan</b>
          <span className="text-xs text-muted">Angkanya sudah terisi. Tinggal pilih satu fokus.</span>
        </span>
        <span className="shrink-0 rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-white">Isi</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/60 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Rapor Mingguan" onClick={(e) => e.target === e.currentTarget && close()}>
          <BackLayer onBack={close} />
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-card px-5 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-lift sm:rounded-3xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-heading">Rapor Mingguan</h2>
                <p className="text-xs text-muted">{d.range}</p>
              </div>
              <button type="button" data-no-busy onClick={close} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full bg-paper text-muted"><X className="h-4 w-4" /></button>
            </div>
            <ReviewForm d={d} onSaved={() => { close(); toast("Fokus tersimpan ✓"); cheerToast("laporan"); }} />
          </div>
        </div>
      )}
    </>
  );
}
