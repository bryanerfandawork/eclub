"use client";

import { useState } from "react";
import { Check, ChevronDown, Plus, X } from "lucide-react";
import { cleanSection, sameSection, sectionKey, similarSection } from "@/lib/variants";

/**
 * Kategori produk: ketuk panah → kategori yang sudah ada + saran. Mengetik = menyaring; yang sama (beda huruf besar atau spasi) dipakai yang lama.
 * onMouseDown dicegah supaya daftar tidak tertutup lebih dulu saat diketuk (iPhone tidak memberi fokus ke tombol).
 * Tidak memakai <datalist>: di Android panahnya tidak bisa dibuka lagi begitu kotaknya terisi.
 */
export function SectionPicker({ value, onChange, list, suggest = [], id = "section" }: { value: string; onChange: (v: string) => void; list: { name: string; count: number }[]; suggest?: string[]; id?: string }) {
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const names = list.map((x) => x.name);
  const k = typing ? sectionKey(value) : "";
  const have = list.filter((x) => !k || sectionKey(x.name).includes(k));
  const ideas = suggest.filter((x) => !sameSection(x, names) && (!k || sectionKey(x).includes(k)));
  const clean = cleanSection(value);
  const same = sameSection(clean, names);
  const near = similarSection(clean, names);
  const pick = (v: string) => { onChange(v); setOpen(false); setTyping(false); };
  const done = () => { setTyping(false); if (same && same !== value) onChange(same); else if (clean !== value) onChange(clean); };
  return (
    <div onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) { setOpen(false); done(); } }}>
      <div className="relative">
        <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} autoComplete="off" maxLength={40} value={value} placeholder="Pilih atau ketik kategori baru"
          onChange={(e) => { onChange(e.target.value); setTyping(true); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); done(); setOpen(false); } if (e.key === "Escape") setOpen(false); }}
          className="input pr-20" />
        <span className="absolute right-1 top-1/2 flex -translate-y-1/2">
          {value && <button type="button" onClick={() => { onChange(""); setTyping(false); }} aria-label="Kosongkan kategori" className="grid h-10 w-9 place-items-center text-muted"><X className="h-4 w-4" /></button>}
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setTyping(false); setOpen(!open); }} aria-label={open ? "Tutup daftar kategori" : "Buka daftar kategori"} aria-expanded={open} className="grid h-10 w-10 place-items-center rounded-lg text-heading"><ChevronDown className={`h-5 w-5 transition ${open ? "rotate-180" : ""}`} /></button>
        </span>
      </div>
      {open && (
        <div id={`${id}-list`} onMouseDown={(e) => e.preventDefault()} className="mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-line bg-white shadow-soft">
          {have.length > 0 && <p className="px-3 pt-2 text-[11px] font-bold uppercase tracking-wide text-muted">Kategori Anda</p>}
          {have.map((x) => (
            <button key={x.name} type="button" onClick={() => pick(x.name)} className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm font-semibold text-heading hover:bg-paper">
              <span className="min-w-0 flex-1 truncate">{x.name}</span><span className="text-xs font-normal text-muted">{x.count} produk</span>{same === x.name && <Check className="h-4 w-4 text-success" />}
            </button>
          ))}
          {ideas.length > 0 && <p className="border-t border-line px-3 pt-2 text-[11px] font-bold uppercase tracking-wide text-muted">Saran</p>}
          {ideas.length > 0 && <div className="flex flex-wrap gap-2 p-3">{ideas.map((x) => <button key={x} type="button" onClick={() => pick(x)} className="rounded-full border border-line px-3 py-2 text-sm hover:border-brand/40">{x}</button>)}</div>}
          {typing && clean && !same && <button type="button" onClick={() => pick(clean)} className="flex min-h-11 w-full items-center gap-2 border-t border-line px-3 text-left text-sm font-semibold text-brand hover:bg-paper"><Plus className="h-4 w-4" /> Buat kategori &quot;{clean}&quot;</button>}
          {!have.length && !ideas.length && !clean && <p className="p-3 text-sm text-muted">Belum ada kategori. Ketik nama kategori pertama Anda.</p>}
        </div>
      )}
      {near && !open && <p className="mt-1.5 text-xs text-heading">Mirip dengan kategori <b>{near}</b>. <button type="button" onClick={() => pick(near)} className="font-bold text-brand underline">Pakai {near}</button></p>}
    </div>
  );
}
