"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { useBackGuard } from "@/lib/use-back-guard";

/** Lembar dari bawah. Tombol kembali HP menutup lembar ini, bukan keluar dari halaman. */
export function Lembar({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode | ((close: () => void) => ReactNode); tall?: boolean }) {
  const close = useBackGuard(onClose);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [close]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" data-no-busy aria-label="Tutup" onClick={close} className="absolute inset-0 bg-black/50" />
      <div className={`relative flex w-full max-w-lg flex-col rounded-t-3xl bg-white text-ink shadow-lift lg:rounded-3xl ${tall ? "h-[86dvh]" : "max-h-[86dvh]"}`}>
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
          <h2 className="text-lg font-bold text-heading">{title}</h2>
          <button type="button" data-no-busy onClick={close} aria-label="Tutup" className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-muted">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="pb-safe flex min-h-0 flex-1 flex-col overflow-y-auto px-5">
          {typeof children === "function" ? children(close) : children}
          <div className="h-4 shrink-0" />
        </div>
      </div>
    </div>
  );
}
