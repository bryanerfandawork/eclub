"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import type { DreamDay } from "@/lib/dream-daily-server";
import { DreamPicture } from "./dream-picture";
import { DreamToday } from "./dream-today";

/** Satu mimpi, kecil: foto, nama, alasannya dalam satu baris, lalu tombol cepatnya. */
function Row({ d }: { d: DreamDay }) {
  const { id, title, category, scene, why, target, saved } = d.dream;
  const pct = target ? Math.min(100, Math.floor((saved / target) * 100)) : null;
  return (
    <div className="p-3.5">
      <Link href={`/goals/${id}`} className="flex items-center gap-3" aria-label={`Buka mimpi ${title}`}>
        <span className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl ring-1 ring-line"><DreamPicture d={{ id, title, category, scene }} photo={d.photo} glow={d.glow} still className="block h-full w-full" /></span>
        <span className="min-w-0 flex-1">
          <b className="line-clamp-1 text-[15px] break-words text-heading">{title}</b>
          {d.closer ? <span className="line-clamp-1 text-xs font-semibold text-success">Hari ini lebih dekat: {d.closer} 🎉</span> : why ? <span className="line-clamp-1 text-xs text-muted">{why}</span> : null}
          {pct !== null && <span className="mt-1.5 flex items-center gap-2 text-[11px] font-bold text-brand"><span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-paper"><span className="block h-full rounded-full bg-gold" style={{ width: `${Math.max(pct, 3)}%` }} /></span>{pct}%</span>}
        </span>
      </Link>
      <DreamToday d={d} small />
    </div>
  );
}

/**
 * Mimpi di Hari ini (Ridha, 1 Jan 2027): kecil, berfoto, dengan tombol cepat. Ditekan, semua mimpi terbuka ke bawah.
 * Yang lengkap dan bergambar besar ada di Taman (dream-hero.tsx). Datanya satu: getDreamDayList().
 */
export function DreamStrip({ list }: { list: DreamDay[] }) {
  const [open, setOpen] = useState(false);
  const more = list.length - 1;
  return (
    <section id="mimpi" aria-label="Mimpi saya" className="card scroll-mt-24 divide-y divide-line overflow-hidden p-0">
      {(open ? list : list.slice(0, 1)).map((d) => <Row key={d.dream.id} d={d} />)}
      <div className="flex items-center justify-between gap-3 px-3.5 text-xs font-semibold text-brand">
        {more > 0 ? (
          <button type="button" data-no-busy aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 items-center gap-1">
            {open ? "Tutup" : `Semua mimpi (${list.length})`} <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
          </button>
        ) : (
          <Link href="/goals/baru" className="flex min-h-11 items-center gap-1"><Plus className="h-4 w-4" /> Tambah mimpi</Link>
        )}
        <Link href="/dashboard#mimpi" className="flex min-h-11 items-center">Lengkapnya di Taman ›</Link>
      </div>
    </section>
  );
}
