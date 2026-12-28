"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Check, Pencil, X } from "lucide-react";
import { saveTodayMenu } from "@/app/actions/today-menu";
import { openMenu } from "@/components/menu-sheet";
import { toast } from "@/components/toast";
import { TODAY_MENU_SIZE, type TodayMenuItem } from "@/lib/today-menu";
import { BackLayer } from "@/lib/back-layer";

/**
 * Tombol fitur di Hari ini: 7 tombol pilihan member + Menu (Ridha, 27 Des 2026).
 * Daftar dan susunan awalnya di `lib/today-menu.ts`. Di laptop tombol Menu tidak tampil karena menunya ada di samping.
 */
export function ServiceGrid({ all, start, picked }: { all: TodayMenuItem[]; start: string[]; picked: string[] }) {
  const [shown, setShown] = useState(picked);
  const [edit, setEdit] = useState(false);
  const key = picked.join();
  // Pilihan bisa berubah dari HP lain atau saat paket berganti.
  useEffect(() => setShown(key.split(",")), [key]);
  return (
    <section aria-label="Fitur">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-bold text-heading">Fitur</h2>
        <button type="button" data-no-busy onClick={() => setEdit(true)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs font-semibold text-brand hover:border-gold">
          <Pencil className="h-3 w-3" /> Ganti
        </button>
      </div>
      <nav aria-label="Tombol fitur" className="grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-8 lg:grid-cols-7">
        {shown
          .map((href) => all.find((i) => i.href === href))
          .filter((i) => i !== undefined)
          .map((i) => (
            <Link key={i.href} href={i.href} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-card text-2xl shadow-soft ring-1 ring-line transition active:scale-95">{i.icon}</span>
              <span className="line-clamp-1 text-xs font-semibold text-heading">{i.label}</span>
            </Link>
          ))}
        <button type="button" onClick={openMenu} className="flex flex-col items-center gap-1.5 text-center lg:hidden" data-tour="menu-strip" data-no-busy>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand text-xl text-white shadow-soft transition active:scale-95">⋯</span>
          <span className="text-xs font-semibold text-heading">Menu</span>
        </button>
      </nav>
      {edit && <Picker all={all} start={start} now={shown} close={() => setEdit(false)} saved={setShown} />}
    </section>
  );
}

function Picker({ all, start, now, close, saved }: { all: TodayMenuItem[]; start: string[]; now: string[]; close: () => void; saved: (x: string[]) => void }) {
  const [sel, setSel] = useState(now);
  const [busy, run] = useTransition();
  const left = TODAY_MENU_SIZE - sel.length;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tap = (href: string) => {
    if (sel.includes(href)) return setSel(sel.filter((x) => x !== href));
    if (!left) return toast("Sudah 7. Lepas satu dulu, lalu pilih yang baru.");
    setSel([...sel, href]);
  };
  const save = () =>
    run(async () => {
      const r = await saveTodayMenu(sel.join() === start.join() ? null : sel).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }));
      if (!r.ok) return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
      saved(sel);
      close();
      toast("Tombol fitur sudah diganti ✓");
    });
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-4 print:hidden" onClick={(e) => e.target === e.currentTarget && close()}>
      <BackLayer onBack={close} />
      <div role="dialog" aria-modal="true" aria-label="Pilih tombol fitur" className="flex max-h-[85dvh] w-full max-w-lg animate-rise flex-col rounded-t-[28px] bg-paper shadow-lift sm:rounded-[28px]">
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
          <div>
            <p className="text-base font-bold text-heading">Pilih 7 tombol</p>
            <p className="text-sm text-muted" aria-live="polite">{left ? `Pilih ${left} lagi` : "Ketuk yang bercentang untuk melepas"}</p>
          </div>
          <button type="button" data-no-busy onClick={close} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-heading shadow-soft" aria-label="Tutup">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="grid flex-1 grid-cols-4 content-start gap-2 overflow-y-auto overscroll-contain px-5 pt-1 pb-4">
          {all.map((i) => {
            const on = sel.includes(i.href);
            return (
              <button
                key={i.href}
                type="button"
                data-no-busy
                aria-pressed={on}
                onClick={() => tap(i.href)}
                className={`relative flex min-w-0 flex-col items-center gap-1 rounded-2xl border bg-card px-1 py-2.5 transition active:scale-95 ${on ? "border-brand ring-1 ring-brand" : left ? "border-line" : "border-line opacity-55"}`}
              >
                <span className="text-2xl">{i.icon}</span>
                <span className="w-full truncate text-center text-[11px] font-semibold text-heading">{i.label}</span>
                {on && (
                  <span className="absolute -top-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-brand text-white">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="pb-safe flex items-center gap-3 border-t border-line/70 px-5 pt-3">
          <button type="button" data-no-busy onClick={() => setSel(start)} className="mb-4 shrink-0 text-sm font-semibold text-muted hover:text-brand">
            Susunan awal
          </button>
          <button type="button" data-no-busy disabled={busy || left > 0} onClick={save} className="btn-primary mb-4 flex-1 py-3 disabled:opacity-50">
            {busy ? "Menyimpan…" : left ? `Pilih ${left} lagi` : "Simpan"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
