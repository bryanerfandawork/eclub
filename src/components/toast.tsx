"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle, Sparkles, X } from "lucide-react";
import { cheer, CHEER_KINDS, type CheerKind } from "@/lib/praise";

type Kind = "ok" | "error" | "cheer";
type Item = { id: number; text: string; kind: Kind };

/** Tampilkan pesan singkat di bawah layar dari mana saja (komponen klien). */
export function toast(text: string, kind: Kind = "ok") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("eclub:toast", { detail: { text, kind } }));
}

/** Kata-kata semangat acak (lib/praise.ts) dengan nama depan pengguna. */
export function cheerToast(kind: CheerKind) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("eclub:cheer", { detail: kind }));
}

/**
 * Pesan singkat (toast). Bisa dipanggil lewat toast() di klien, atau dari server
 * dengan redirect ke URL yang membawa ?pesan=... (dan ?pesan_jenis=error bila gagal).
 */
export function Toaster({ first = "" }: { first?: string }) {
  const [items, setItems] = useState<Item[]>([]);
  // Pujian memanggil nama depan yang didaftarkan pengguna (Ridha, 14 Des 2026).
  const firstRef = useRef(first);
  firstRef.current = first;
  const pathname = usePathname();
  const search = useSearchParams();

  useEffect(() => {
    const push = (text: string, kind: Kind) => {
      const id = Date.now() + Math.random();
      // Pujian cukup satu di layar: yang baru menggantikan yang lama.
      setItems((s) => [...(kind === "cheer" ? s.filter((x) => x.kind !== "cheer") : s).slice(-2), { id, text, kind }]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), kind === "cheer" ? 5500 : 4000);
    };
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ text: string; kind: Kind }>).detail;
      if (d?.text) push(d.text, d.kind ?? "ok");
    };
    // Kata-kata semangat (Ridha, 14 Des 2026): form dengan data-cheer="rencana|kebiasaan|…" memunculkan pujian acak setelah dikirim.
    const onSubmit = (e: Event) => {
      const kind = (e.target as HTMLElement | null)?.closest?.("form")?.getAttribute("data-cheer");
      if (kind && CHEER_KINDS.has(kind)) window.setTimeout(() => push(cheer(kind as CheerKind, firstRef.current), "cheer"), 700);
    };
    const onCheer = (e: Event) => {
      const kind = (e as CustomEvent<string>).detail;
      if (kind && CHEER_KINDS.has(kind)) push(cheer(kind as CheerKind, firstRef.current), "cheer");
    };
    window.addEventListener("eclub:cheer", onCheer);
    const clear = () => setItems((s) => s.filter((x) => x.kind !== "cheer"));
    window.addEventListener("eclub:cheer-clear", clear);
    window.addEventListener("eclub:toast", on);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      window.removeEventListener("eclub:toast", on);
      window.removeEventListener("eclub:cheer-clear", clear);
      window.removeEventListener("eclub:cheer", onCheer);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, []);

  // Pesan dari server lewat URL: tampilkan sekali lalu hapus dari alamat.
  useEffect(() => {
    const text = search.get("pesan");
    const puji = search.get("pujian");
    if (!text && !puji) return;
    if (text) toast(text.slice(0, 160), search.get("pesan_jenis") === "error" ? "error" : "ok");
    // ?pujian=tugas dari server: kalimat dipilih di HP supaya tidak berulang dalam 7 hari.
    if (puji && CHEER_KINDS.has(puji)) window.setTimeout(() => toast(cheer(puji as CheerKind, first), "cheer"), text ? 500 : 0);
    const url = new URL(location.href);
    url.searchParams.delete("pesan");
    url.searchParams.delete("pujian");
    url.searchParams.delete("pesan_jenis");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    // first hanya dipakai saat pesan datang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, search]);

  if (!items.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 lg:bottom-6 print:hidden" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-lg animate-[toastin_.2s_ease-out] ${t.kind === "error" ? "bg-danger" : t.kind === "cheer" ? "bg-gradient-to-r from-brand to-brand-deep ring-1 ring-gold/50" : "bg-ink"}`}
        >
          {t.kind === "error" ? <AlertCircle className="h-4 w-4 shrink-0" /> : t.kind === "cheer" ? <Sparkles className="h-4 w-4 shrink-0 text-gold" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-gold" />}
          <span>{t.text}</span>
          <button type="button" onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))} className="ml-1 opacity-70 hover:opacity-100" aria-label="Tutup">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
