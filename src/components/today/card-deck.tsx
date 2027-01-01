"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, ChevronRight, Lock, Plus, SlidersHorizontal, X } from "lucide-react";
import { saveTodayCards } from "@/app/actions/today-menu";
import { toast } from "@/components/toast";
import { BackLayer } from "@/lib/back-layer";
import { MAX_CARDS, type MiniCard, type MiniData } from "@/lib/today-cards";

export type DeckProps = {
  all: MiniCard[];
  start: string[];
  picked: string[];
  /** Kartu yang dikirim bersama halaman, per href. */
  rich: Record<string, ReactNode>;
  /** Plus dan Pro AI: boleh mengatur isi dan urutannya. */
  edit: boolean;
  /** Berubah setiap halaman dimuat ulang, supaya kartu yang sudah terbuka ikut segar. */
  stamp: number;
};

/**
 * Kartu geser di Hari ini (Ridha, 1 Jan 2027): digeser, muncul rekap singkat fitur lain, angka pekan ini, dan hasil tes. Kartu pertama = kabar + 4 tombol harian.
 * Isi kartu baru diambil saat dibuka (/api/mini), jadi menambah kartu tidak memperlambat halaman.
 * Tingginya mengikuti kartu yang sedang tampil, bukan yang paling tinggi.
 */
export function CardDeck({ all, start, picked, rich, edit, stamp, children }: DeckProps & { children: ReactNode }) {
  const [shown, setShown] = useState(picked);
  const [at, setAt] = useState(0);
  const [height, setHeight] = useState<number>();
  const [panel, setPanel] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  const key = picked.join();
  useEffect(() => setShown(key.split(",").filter(Boolean)), [key]);
  const cards = shown.map((h) => all.find((i) => i.href === h)).filter((i) => i !== undefined);
  const count = cards.length + (edit ? 1 : 2);

  // Tinggi mengikuti kartu yang tampil.
  useEffect(() => {
    const el = track.current?.children[at] as HTMLElement | undefined;
    if (!el) return;
    const fit = () => setHeight(el.offsetHeight);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [at, count]);
  // Nama kartu yang aktif selalu terlihat di barisnya. Hanya barisnya yang digeser, bukan halamannya.
  useEffect(() => {
    const row = chips.current;
    const c = row?.children[at] as HTMLElement | undefined;
    if (row && c) row.scrollTo({ left: c.offsetLeft - (row.clientWidth - c.offsetWidth) / 2, behavior: "smooth" });
  }, [at]);

  const step = () => {
    const [a, b] = [...(track.current?.children ?? [])] as HTMLElement[];
    return a && b ? b.offsetLeft - a.offsetLeft : 1;
  };
  const go = (i: number) => track.current?.scrollTo({ left: i * step(), behavior: "smooth" });
  const onScroll = () => {
    const i = Math.max(0, Math.min(count - 1, Math.round((track.current?.scrollLeft ?? 0) / step())));
    if (i !== at) setAt(i);
  };

  const names = [{ icon: "☀️", label: "Hari ini" }, ...cards, ...(edit ? [] : [{ icon: "✨", label: "Kartu lain" }])];
  const slide = (i: number) => ({ role: "group", "aria-label": names[i].label, inert: i !== at, className: "w-full shrink-0 snap-center" }) as const;
  return (
    <section aria-label="Kartu cepat, geser untuk fitur lain">
      <div className="mb-2 flex items-center gap-2">
        <div ref={chips} className="relative -ml-5 flex min-w-0 flex-1 gap-1.5 overflow-x-auto pl-5 [scrollbar-width:none] lg:ml-0 lg:pl-0 [&::-webkit-scrollbar]:hidden">
          {names.map((n, i) => (
            <button key={`${n.label}-${i}`} type="button" data-no-busy aria-current={i === at} onClick={() => go(i)} className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold transition ${i === at ? "bg-brand text-white" : "bg-card text-heading ring-1 ring-line"}`}>
              <span aria-hidden>{n.icon}</span> {n.label}
            </button>
          ))}
        </div>
        <button type="button" data-no-busy onClick={() => setPanel(true)} aria-label="Atur kartu" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-card text-brand hover:border-gold">
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      </div>
      <div ref={track} onScroll={onScroll} style={{ height }} className="-mx-5 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain px-5 transition-[height] duration-200 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
        <div {...slide(0)}>{children}</div>
        {cards.map((c, i) => (
          <div key={c.href} {...slide(i + 1)}>{rich[c.href] ?? <Mini c={c} on={at > 0 && Math.abs(at - i - 1) <= 1} stamp={stamp} />}</div>
        ))}
        {!edit && <div {...slide(count - 1)}><More /></div>}
      </div>
      <div className="mt-2 flex justify-center gap-1.5" aria-hidden>
        {names.map((n, i) => <span key={`${n.label}-${i}`} className={`h-1.5 rounded-full transition-all ${i === at ? "w-4 bg-brand" : "w-1.5 bg-line"}`} />)}
      </div>
      {panel && (edit ? <Editor all={all} start={start} now={shown} close={() => setPanel(false)} saved={(x) => { setShown(x); go(0); }} /> : <Sheet title="Atur kartu" sub="Terbuka di Plus dan Pro AI" close={() => setPanel(false)}><div className="px-5 pb-6"><More /></div></Sheet>)}
    </section>
  );
}

/** Kartu mini: paling banyak 3 baris dari catatan member, lalu tombol cepat. */
function Mini({ c, on, stamp }: { c: MiniCard; on: boolean; stamp: number }) {
  const [data, setData] = useState<MiniData | null>(null);
  const [bad, setBad] = useState(false);
  const [again, setAgain] = useState(0);
  const got = useRef("");
  useEffect(() => {
    const want = `${stamp}-${again}`;
    if (!on || !c.live || got.current === want) return;
    got.current = want;
    setBad(false);
    fetch(`/api/mini?k=${encodeURIComponent(c.href)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: MiniData) => setData(j))
      .catch(() => setBad(true));
  }, [on, c.live, c.href, stamp, again]);
  const rows = data?.rows;
  return (
    <section className="card p-4" aria-label={c.label}>
      <Link href={c.href} className="flex min-h-9 items-center gap-2">
        <span className="text-xl" aria-hidden>{c.icon}</span>
        <b className="min-w-0 flex-1 text-heading">{c.label}</b>
        <span className="text-xs font-bold text-brand">Buka ›</span>
      </Link>
      {c.live && !rows && !bad && <div className="mt-2 h-24 animate-pulse rounded-xl bg-line/40" aria-hidden />}
      {bad && !rows && (
        <p className="mt-2 flex items-center justify-between gap-2 text-sm text-muted">Belum berhasil dimuat.<button type="button" data-no-busy onClick={() => setAgain((n) => n + 1)} className="min-h-9 rounded-full border border-line px-3 text-xs font-semibold text-brand">Coba lagi</button></p>
      )}
      {!!data?.stats && (
        <dl className="mt-2 grid grid-cols-4 gap-2 text-center">
          {data.stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse rounded-xl bg-paper px-1 py-2">
              <dt className="text-[11px] leading-tight text-muted">{s.label}</dt>
              <dd className="text-lg font-extrabold text-heading">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {!!rows?.length && (
        <ul className="mt-1 divide-y divide-line">
          {rows.map((r, i) => (
            <li key={`${r.href}-${i}`}>
              <Link href={r.href} className="flex min-h-12 items-center gap-3 py-2 text-sm">
                <span className="w-6 shrink-0 text-center text-lg" aria-hidden>{r.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-heading">{r.title}</span>
                  {r.note && <span className={`block truncate text-xs ${r.alert ? "font-semibold text-danger" : "text-muted"}`}>{r.note}</span>}
                </span>
                {r.value ? <b className="shrink-0 text-heading">{r.value}</b> : <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(!c.live || (rows?.length === 0 && !data?.stats)) && <p className="mt-1 text-sm text-muted">{c.live ? `Belum ada yang perlu dilihat. ${c.text}` : c.text}</p>}
      {c.quick.length > 0 && (
        <div className="mt-3 flex gap-2">
          {c.quick.map(([label, href], i) => <Link key={label} href={href} className={`${i ? "btn-ghost" : "btn-primary"} flex-1 py-2 text-sm`}>{label}</Link>)}
        </div>
      )}
    </section>
  );
}

/** Gratis: susunan kartunya tetap, dan melihat apa yang terbuka di Plus. */
function More() {
  return (
    <section className="rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm" aria-label="Kartu lain di Plus">
      <b className="flex items-center gap-2 text-heading"><Lock className="h-4 w-4 text-brand" aria-hidden /> Kartu lain terbuka di Plus</b>
      <p className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold text-heading">
        {["🏪 Bisnis", "💳 Tagihan", "📦 Stok", "🗓️ Acara", "🎯 Target", "🔔 Pengingat", "dan lainnya"].map((t) => <span key={t} className="rounded-full bg-card px-2.5 py-1">{t}</span>)}
      </p>
      <p className="mt-2 text-muted">Pilih sendiri kartunya, lalu urutkan sesuai kebutuhan Anda.</p>
      <Link href="/fitur-plus" className="btn-gold mt-3 w-full py-2.5">Lihat EClub Plus</Link>
    </section>
  );
}

function Sheet({ title, sub, close, children }: { title: string; sub: string; close: () => void; children: ReactNode }) {
  const shut = useRef(close);
  useEffect(() => {
    shut.current = close;
  });
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && shut.current();
    window.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
  }, []);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-4 print:hidden" onClick={(e) => e.target === e.currentTarget && close()}>
      <BackLayer onBack={close} />
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[85dvh] w-full max-w-lg animate-rise flex-col rounded-t-[28px] bg-paper shadow-lift sm:rounded-[28px]">
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
          <div>
            <p className="text-base font-bold text-heading">{title}</p>
            <p className="text-sm text-muted">{sub}</p>
          </div>
          <button type="button" data-no-busy onClick={close} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-heading shadow-soft" aria-label="Tutup"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function Editor({ all, start, now, close, saved }: { all: MiniCard[]; start: string[]; now: string[]; close: () => void; saved: (x: string[]) => void }) {
  const [sel, setSel] = useState(now);
  const [busy, run] = useTransition();
  const of = (h: string) => all.find((i) => i.href === h);
  const move = (i: number, by: number) => {
    const n = [...sel];
    [n[i], n[i + by]] = [n[i + by], n[i]];
    setSel(n);
  };
  const add = (h: string) => (sel.length >= MAX_CARDS ? toast(`Paling banyak ${MAX_CARDS} kartu. Lepas satu dulu.`) : setSel([...sel, h]));
  const save = () =>
    run(async () => {
      const r = await saveTodayCards(sel.join() === start.join() ? null : sel).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }));
      if (!r.ok) return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
      saved(sel);
      close();
      toast("Kartu sudah diatur ✓");
    });
  const btn = "grid h-10 w-10 shrink-0 place-items-center rounded-full text-heading disabled:opacity-25";
  return (
    <Sheet title="Atur kartu" sub="Kartu Hari ini selalu yang pertama" close={close}>
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
        <ul className="divide-y divide-line rounded-2xl bg-card px-3">
          {sel.map((h, i) => (
            <li key={h} className="flex min-h-12 items-center gap-2 text-sm font-semibold text-heading">
              <span className="text-xl" aria-hidden>{of(h)?.icon}</span>
              <span className="min-w-0 flex-1 truncate">{of(h)?.label}</span>
              <button type="button" data-no-busy disabled={!i} onClick={() => move(i, -1)} className={btn} aria-label={`Naikkan ${of(h)?.label}`}><ArrowUp className="h-4 w-4" /></button>
              <button type="button" data-no-busy disabled={i === sel.length - 1} onClick={() => move(i, 1)} className={btn} aria-label={`Turunkan ${of(h)?.label}`}><ArrowDown className="h-4 w-4" /></button>
              <button type="button" data-no-busy onClick={() => setSel(sel.filter((x) => x !== h))} className={`${btn} text-muted`} aria-label={`Lepas ${of(h)?.label}`}><X className="h-4 w-4" /></button>
            </li>
          ))}
          {!sel.length && <li className="py-3 text-sm text-muted">Belum ada kartu. Pilih di bawah.</li>}
        </ul>
        <p className="mt-4 mb-2 text-sm font-bold text-heading">Tambah kartu</p>
        <div className="flex flex-wrap gap-2">
          {all.filter((i) => !sel.includes(i.href)).map((i) => (
            <button key={i.href} type="button" data-no-busy onClick={() => add(i.href)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-sm font-semibold text-heading active:scale-95">
              <span aria-hidden>{i.icon}</span> {i.label} <Plus className="h-3.5 w-3.5 text-brand" aria-hidden />
            </button>
          ))}
        </div>
      </div>
      <div className="pb-safe flex items-center gap-3 border-t border-line/70 px-5 pt-3">
        <button type="button" data-no-busy onClick={() => setSel(start)} className="mb-4 shrink-0 text-sm font-semibold text-muted hover:text-brand">Susunan awal</button>
        <button type="button" data-no-busy disabled={busy || !sel.length} onClick={save} className="btn-primary mb-4 flex-1 py-3 disabled:opacity-50">{busy ? "Menyimpan…" : "Simpan"}</button>
      </div>
    </Sheet>
  );
}
