"use client";

import { Suspense, use, useEffect, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { CardDeck, type DeckProps } from "./card-deck";

export type DayKey = "uang" | "kebiasaan" | "syukur" | "tugas";
/** Hitungannya sama dengan makanan di Taman (getFeedPlan). late = terlambat dari hari lain. */
export type DayState = Record<DayKey, { ready: boolean; done: number; total: number; late?: number }>;

const TILES: { key: DayKey; emoji: string; label: string; /** Bagian yang dibuka dari link atau notifikasi. */ id: string }[] = [
  { key: "uang", emoji: "💸", label: "Uang", id: "keuangan" },
  { key: "kebiasaan", emoji: "🔁", label: "Kebiasaan", id: "kebiasaan" },
  { key: "syukur", emoji: "🙏", label: "Syukur", id: "isi-syukur" },
  { key: "tugas", emoji: "✅", label: "Tugas", id: "rencana" },
];

/** Buka tombol yang memuat bagian ini (dipakai link #, notifikasi, dan tombol makanan di Taman). */
export function openPanelOf(el: Element) {
  const key = el.closest<HTMLElement>("[data-panel]")?.dataset.panel;
  if (key) window.dispatchEvent(new CustomEvent("eclub:panel", { detail: key }));
}

function Grid({ day, open, toggle }: { day: DayState | null; open: DayKey | null; toggle: (k: DayKey) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {TILES.map(({ key, emoji, label }) => {
        const s = day?.[key];
        const pct = s?.total ? Math.round((s.done / s.total) * 100) : 0;
        return (
          <button
            key={key}
            type="button"
            data-no-busy
            aria-expanded={open === key}
            aria-controls={`panel-${key}`}
            aria-label={`${label}${s ? `, ${s.ready ? "sudah selesai" : s.total ? `${s.done} dari ${s.total} selesai` : "belum ada"}${s.late ? `, ${s.late} terlambat` : ""}` : ""}. ${open === key ? "Tutup" : "Buka"} isinya`}
            onClick={() => toggle(key)}
            className={`relative flex min-h-[76px] w-full min-w-0 flex-col items-center rounded-2xl px-1 py-2 text-center transition active:scale-95 ${s?.ready ? "bg-success/10" : "bg-paper"} ${open === key ? "ring-2 ring-brand" : ""}`}
          >
            <span className="text-2xl leading-tight" aria-hidden>{emoji}</span>
            <span className="mt-0.5 max-w-full truncate text-[11px] leading-tight font-semibold text-heading">{label}</span>
            {s?.ready ? (
              <span className="mt-1 inline-flex items-center gap-0.5 text-[11px] leading-tight font-bold text-success"><Check className="h-3 w-3" strokeWidth={3.5} aria-hidden /> Beres</span>
            ) : (
              <>
                <span className="mt-1 h-1 w-9 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-gold" style={{ width: `${pct}%` }} /></span>
                <span className="mt-0.5 min-h-3.5 text-[11px] leading-tight text-muted">{s ? (s.total ? `${s.done}/${s.total}` : "Mulai") : ""}</span>
              </>
            )}
            {!!s?.late && <span className="absolute -top-1.5 -right-1 rounded-full bg-danger px-1.5 py-0.5 text-[10px] leading-none font-bold text-white ring-2 ring-card">{s.late} telat</span>}
          </button>
        );
      })}
    </div>
  );
}
const Live = ({ day, ...p }: { day: Promise<DayState | null>; open: DayKey | null; toggle: (k: DayKey) => void }) => <Grid day={use(day)} {...p} />;

/**
 * 4 tombol harian (Ridha, 1 Jan 2027): bentuknya sama dengan tombol makanan di Taman. Ditekan, isinya muncul di tempat, yang lain menutup.
 * Semua isi tetap ada di halaman walau tertutup, supaya #rencana, #kebiasaan-<id>, dan link notifikasi lain menemukan tempatnya.
 */
export function DayTiles({ day, panels, deck, children, start = null }: { /** Kartu geser: kartu harian ini yang pertama. */ deck: DeckProps;  day: Promise<DayState | null>; panels: Record<DayKey, ReactNode>; /** Tulisan "Ada kabar apa" di atas tombolnya. */ children?: ReactNode; /** Terbuka sejak awal. */ start?: DayKey | null }) {
  const [open, setOpen] = useState<DayKey | null>(start);
  useEffect(() => {
    const on = (e: Event) => setOpen((e as CustomEvent<DayKey>).detail);
    window.addEventListener("eclub:panel", on);
    return () => window.removeEventListener("eclub:panel", on);
  }, []);
  // Daftar pendek di bawah menyembunyikan bagian yang sedang terbuka lengkap di sini.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("eclub:panel-now", { detail: open }));
  }, [open]);
  const toggle = (k: DayKey) => {
    const next = open === k ? null : k;
    setOpen(next);
    // Alamatnya ikut, supaya kembali dari halaman tugas membuka tombol yang sama.
    const url = new URL(window.location.href);
    url.hash = next ? TILES.find((t) => t.key === next)!.id : "";
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  };
  return (
    <div className="space-y-3">
      <CardDeck {...deck}>
      <section className="card p-4" aria-label="Isi hari ini">
        {children}
        <Suspense fallback={<Grid day={null} open={open} toggle={toggle} />}>
          <Live day={day} open={open} toggle={toggle} />
        </Suspense>
      </section>
      </CardDeck>
      {TILES.map(({ key }) => (
        <div key={key} id={`panel-${key}`} data-panel={key} hidden={open !== key} className="space-y-3">
          {panels[key]}
        </div>
      ))}
    </div>
  );
}
