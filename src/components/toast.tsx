"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

type Kind = "ok" | "error";
type Item = { id: number; text: string; kind: Kind };

/** Tampilkan pesan singkat di bawah layar dari mana saja (komponen klien). */
export function toast(text: string, kind: Kind = "ok") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("eclub:toast", { detail: { text, kind } }));
}

/**
 * Pesan singkat (toast). Bisa dipanggil lewat toast() di klien, atau dari server
 * dengan redirect ke URL yang membawa ?pesan=... (dan ?pesan_jenis=error bila gagal).
 */
export function Toaster() {
  const [items, setItems] = useState<Item[]>([]);
  const pathname = usePathname();
  const search = useSearchParams();

  useEffect(() => {
    const push = (text: string, kind: Kind) => {
      const id = Date.now() + Math.random();
      setItems((s) => [...s.slice(-2), { id, text, kind }]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4000);
    };
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ text: string; kind: Kind }>).detail;
      if (d?.text) push(d.text, d.kind ?? "ok");
    };
    window.addEventListener("eclub:toast", on);
    return () => window.removeEventListener("eclub:toast", on);
  }, []);

  // Pesan dari server lewat URL: tampilkan sekali lalu hapus dari alamat.
  useEffect(() => {
    const text = search.get("pesan");
    if (!text) return;
    toast(text.slice(0, 160), search.get("pesan_jenis") === "error" ? "error" : "ok");
    const url = new URL(location.href);
    url.searchParams.delete("pesan");
    url.searchParams.delete("pesan_jenis");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }, [pathname, search]);

  if (!items.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 lg:bottom-6 print:hidden" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-lg animate-[toastin_.2s_ease-out] ${t.kind === "error" ? "bg-danger" : "bg-ink"}`}
        >
          {t.kind === "error" ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-gold" />}
          <span>{t.text}</span>
          <button type="button" onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))} className="ml-1 opacity-70 hover:opacity-100" aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
