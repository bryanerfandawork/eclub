"use client";

import { useState } from "react";
import { ITEM_NOTE_MAX, noteLines } from "@/lib/shop";

/** Catatan untuk satu barang (SQL 144): nama & nomor jersey, ucapan, permintaan khusus. Beli banyak = satu baris per barang. Dipakai di Kasir dan toko online. */
export function ItemNote({ name, qty, value, onChange }: { name: string; qty: number; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!open && !value) return <button type="button" onClick={() => setOpen(true)} className="mt-0.5 py-1 text-xs font-semibold text-brand">+ Catatan</button>;
  const many = qty > 1;
  const filled = noteLines(value).length;
  return (
    <div className="mt-1.5">
      <textarea
        autoFocus={open && !value}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={many ? Math.min(6, Math.max(2, value.split("\n").length + 1)) : 1}
        maxLength={ITEM_NOTE_MAX}
        placeholder={many ? "Satu baris satu barang\nmis. Nomor 10, Budi" : "mis. Nomor 10, Budi"}
        className="input text-sm"
        aria-label={`Catatan ${name}`}
      />
      {many && filled > 0 && <p className="mt-0.5 text-[11px] text-muted">{filled} catatan untuk {qty} barang</p>}
    </div>
  );
}
