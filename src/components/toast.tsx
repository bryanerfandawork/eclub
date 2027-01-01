"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle, Sparkles, X } from "lucide-react";
import { cheer, CHEER_KINDS, type CheerKind } from "@/lib/praise";

type Kind = "ok" | "error" | "cheer";
/** base = kabar asalnya ("3 isian tersimpan") bila pujian digabung ke kabar itu. */
type Item = { id: number; text: string; kind: Kind; at: number; base?: string };

/** Buang pujiannya saja. Kabar yang sudah menyatu dengannya kembali seperti semula. */
const unpraise = (x: Item): Item[] => (x.kind !== "cheer" ? [x] : x.base ? [{ ...x, text: x.base, kind: "ok", base: undefined }] : []);

/** Tampilkan pesan singkat di bawah layar dari mana saja (komponen klien). */
export function toast(text: string, kind: Kind = "ok") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("eclub:toast", { detail: { text, kind } }));
}

/** Kata-kata semangat acak (lib/praise.ts) dengan nama depan pengguna. Panggil setelah simpanan berhasil. */
export function cheerToast(kind: CheerKind) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("eclub:cheer", { detail: kind }));
}

/** Untuk form useActionState: memuji sekali setiap kali berhasil disimpan (ada state.message, tanpa error). */
export function useCheer(state: { message?: string; error?: string } | null | undefined, kind: CheerKind) {
  const last = useRef<unknown>(null);
  useEffect(() => {
    if (!state?.message || state.error || last.current === state) return;
    last.current = state;
    cheerToast(kind);
  }, [state, kind]);
}

/** Pujian kedua dalam waktu sedekat ini tidak ditampilkan. */
const CHEER_GAP = 1500;
/** Selama ini setelah pop-up Teman Tumbuh muncul, pujian kecil diam: pop-up itu sudah memuji. */
const POPUP_QUIET = 4000;
/** Pujian yang datang segera setelah kabar "tersimpan" digabung ke kabar itu, jadi cukup satu kotak. */
const JOIN_MS = 1500;
/** Kabar dengan tulisan sama dalam waktu sedekat ini dianggap kabar yang sama. */
const SAME_MS = 2000;
/** Form data-cheer yang tidak kunjung selesai dianggap tidak berhasil: tidak dipuji. */
const FORM_WAIT = 12_000;

/**
 * Pesan singkat (toast). Bisa dipanggil lewat toast() di klien, atau dari server
 * dengan redirect ke URL yang membawa ?pesan=... (dan ?pesan_jenis=error bila gagal).
 * Semua pujian lewat satu pintu di sini (praise), supaya tidak pernah dobel (Ridha, 1 Jan 2027).
 */
export function Toaster({ first = "" }: { first?: string }) {
  const [items, setItems] = useState<Item[]>([]);
  // Pujian memanggil nama depan yang didaftarkan pengguna (Ridha, 14 Des 2026).
  const firstRef = useRef(first);
  firstRef.current = first;
  const pathname = usePathname();
  const search = useSearchParams();

  useEffect(() => {
    let quietUntil = 0;
    let lastCheer = 0;
    let lastError = 0;
    const push = (text: string, kind: Kind) => {
      const at = Date.now();
      const id = at + Math.random();
      if (kind === "error") lastError = at;
      setItems((s) => {
        // Kabar yang persis sama dan masih baru: cukup satu.
        if (s.some((x) => (x.base ?? x.text) === text && at - x.at < SAME_MS)) return s;
        if (kind !== "cheer") return [...s.slice(-2), { id, text, kind, at }];
        // Pujian cukup satu di layar: yang baru menggantikan yang lama, dan menyatu dengan kabar yang baru saja muncul.
        const rest = s.flatMap(unpraise);
        const ok = rest.at(-1);
        if (ok?.kind === "ok" && at - ok.at < JOIN_MS) return [...rest.slice(0, -1), { id, text: `${ok.text}${/[.!?)\p{Extended_Pictographic}✓]\uFE0F?$/u.test(ok.text) ? "" : "."} ${text}`, kind, at, base: ok.text }];
        return [...rest.slice(-2), { id, text, kind, at }];
      });
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), kind === "cheer" ? 5500 : 4000);
    };
    const praise = (kind: string | null | undefined) => {
      const now = Date.now();
      if (!kind || !CHEER_KINDS.has(kind) || now < quietUntil || now - lastCheer < CHEER_GAP) return;
      lastCheer = now;
      push(cheer(kind as CheerKind, firstRef.current), "cheer");
    };
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ text: string; kind: Kind }>).detail;
      if (d?.text) push(d.text, d.kind ?? "ok");
    };
    // Kata-kata semangat (Ridha, 14 Des 2026): form dengan data-cheer="rencana|kebiasaan|…" memunculkan pujian acak
    // setelah BENAR-BENAR selesai disimpan: React mereset form, atau form hilang karena barisnya pindah.
    const waits = new Set<ReturnType<typeof setInterval>>();
    const onSubmit = (e: Event) => {
      const form = (e.target as HTMLElement | null)?.closest?.("form");
      const kind = form?.getAttribute("data-cheer");
      if (!form || !kind) return;
      const began = Date.now();
      const path = location.pathname;
      let saved = false;
      const onReset = () => (saved = true);
      form.addEventListener("reset", onReset, { once: true });
      const wait = setInterval(() => {
        const late = Date.now() - began > FORM_WAIT;
        if (!saved && form.isConnected && !late) return;
        clearInterval(wait);
        waits.delete(wait);
        form.removeEventListener("reset", onReset);
        // Pindah halaman = server mengalihkan atau orangnya pergi: belum tentu tersimpan.
        if (!late && navigator.onLine && lastError < began && location.pathname === path) praise(kind);
      }, 150);
      waits.add(wait);
    };
    const onCheer = (e: Event) => praise((e as CustomEvent<string>).detail);
    window.addEventListener("eclub:cheer", onCheer);
    // Pop-up Teman Tumbuh muncul: pujian kecil ditutup, kabar "tersimpan"-nya tetap.
    const clear = () => {
      quietUntil = Date.now() + POPUP_QUIET;
      setItems((s) => s.flatMap(unpraise));
    };
    window.addEventListener("eclub:cheer-clear", clear);
    window.addEventListener("eclub:toast", on);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      waits.forEach(clearInterval);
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
    // Kabar dan pujiannya digabung jadi satu kotak. Kabar tanpa pujian bisa berarti belum berhasil: form asalnya tidak dipuji.
    if (puji) cheerToast(puji as CheerKind);
    else window.dispatchEvent(new Event("eclub:cheer-clear"));
    const url = new URL(location.href);
    url.searchParams.delete("pesan");
    url.searchParams.delete("pujian");
    url.searchParams.delete("pesan_jenis");
    // null, bukan history.state: dengan state lama Next.js tidak ikut mencatat alamat barunya, lalu pesannya muncul lagi saat halaman diperbarui.
    history.replaceState(null, "", url.pathname + url.search + url.hash);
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
