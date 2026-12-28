"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HelpCircle } from "lucide-react";
import { BackLayer } from "@/lib/back-layer";

/** Judul + tanda tanya yang menempel pada kata terakhir, supaya tanda tanyanya tidak turun sendirian ke baris baru. */
export function TitleInfo({ title, children }: { title: string; children: React.ReactNode }) {
  const cut = title.lastIndexOf(" ") + 1;
  return (
    <>
      {title.slice(0, cut)}
      <span className="whitespace-nowrap">
        {title.slice(cut)}
        <Info>{children}</Info>
      </span>
    </>
  );
}

/**
 * Tanda tanya kecil di sebelah judul (Ridha, 27 Des 2026). Penjelasan tidak ditulis di bawah judul,
 * tetapi muncul sebagai pop-up saat tanda tanyanya diketuk. Judul pop-up diambil dari judul di sebelahnya bila `title` kosong.
 *
 * Yang TIDAK boleh disembunyikan di sini: peringatan (data dihapus, uang keluar), langkah yang wajib, dan status.
 */
export function Info({ title, children, light = false, className = "" }: { title?: string; children: React.ReactNode; light?: boolean; className?: string }) {
  const [heading, setHeading] = useState<string | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const ok = useRef<HTMLButtonElement>(null);
  const open = heading !== null;

  useEffect(() => {
    if (!open) return;
    const from = btn.current;
    ok.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHeading(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      from?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <>
      <button
        ref={btn}
        type="button"
        data-no-busy
        aria-label={title ? `Penjelasan ${title}` : "Lihat penjelasan"}
        aria-haspopup="dialog"
        onClick={(e) => {
          // Bisa dipakai di dalam judul lipatan (summary): jangan ikut membuka lipatannya.
          e.preventDefault();
          e.stopPropagation();
          setHeading(title ?? e.currentTarget.closest("h1,h2,h3,h4,[data-info-title]")?.textContent?.trim() ?? "");
        }}
        className={`relative ml-1.5 inline-grid h-5 w-5 shrink-0 place-items-center rounded-full align-middle transition before:absolute before:-inset-2.5 active:scale-90 ${light ? "text-white/70 hover:text-white" : "text-muted/70 hover:text-brand"} ${className}`}
      >
        <HelpCircle className="h-[18px] w-[18px]" strokeWidth={2} />
      </button>
      {open &&
        createPortal(
          // Event React naik lewat pohon komponen, bukan DOM: tahan di sini supaya kartu induknya tidak ikut tertekan.
          <div
            className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-3 pb-6 print:hidden sm:items-center"
            onClick={(e) => {
              e.stopPropagation();
              if (!(e.target as HTMLElement).closest("[data-info-box]") || (e.target as HTMLElement).closest("a")) setHeading(null);
            }}
          >
            <div data-info-box role="dialog" aria-modal="true" aria-label={heading || "Penjelasan"} className="max-h-[80vh] w-full max-w-sm animate-rise overflow-y-auto rounded-3xl bg-card p-5 text-left text-base font-normal tracking-normal normal-case shadow-xl">
              <BackLayer onBack={() => setHeading(null)} />
              {heading && <p className="text-lg leading-snug font-bold text-heading">{heading}</p>}
              <div className={`text-[15px] leading-relaxed text-ink ${heading ? "mt-2" : ""}`}>{children}</div>
              <button ref={ok} type="button" data-no-busy onClick={() => setHeading(null)} className="btn-primary mt-5 w-full py-3">
                Mengerti
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
