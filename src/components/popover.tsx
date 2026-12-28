"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useBackLayer } from "@/lib/back-layer";

/**
 * Pop-up kecil (mis. "Atur" di poin checklist) yang mudah ditutup:
 * tombol ✕ Tutup, ketuk di luar pop-up, tombol Esc, dan otomatis tertutup setelah Simpan.
 */
export function Popover({ label, title, hint, children }: { label: React.ReactNode; title: string; hint?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  useBackLayer(open, () => {
    if (ref.current) ref.current.open = false;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const close = () => {
      el.open = false;
    };
    const outside = (e: PointerEvent) => {
      if (el.open && !el.contains(e.target as Node)) close();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    // Simpan ditekan: biarkan form terkirim dulu, lalu tutup pop-up.
    const submitted = () => setTimeout(close, 150);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    el.addEventListener("submit", submitted);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
      el.removeEventListener("submit", submitted);
    };
  }, []);

  return (
    <details ref={ref} className="relative" onToggle={(e) => e.target === e.currentTarget && setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer list-none rounded-md px-1.5 py-0.5 text-xs font-semibold text-brand hover:bg-paper" title={hint}>
        {label}
      </summary>
      <div className="absolute right-0 z-20 mt-1 w-64 rounded-xl border border-line bg-white p-3 shadow-soft">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-heading">{title}</p>
          <button
            type="button"
            onClick={() => {
              if (ref.current) ref.current.open = false;
            }}
            className="flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-muted hover:bg-paper hover:text-ink"
            aria-label="Tutup"
          >
            <X className="h-3.5 w-3.5" /> Tutup
          </button>
        </div>
        {children}
      </div>
    </details>
  );
}
