"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useActionState } from "@/lib/action-state";
import { adjustStock } from "@/app/actions/bisnis";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { qtyLabel } from "@/lib/shop";

type P = { id: string; name: string; cost: number; stock: number; track: boolean; min: number; unit: string | null; price?: number; group: string; groupName: string; label: string };
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

export function StockTable({ products }: { products: P[] }) {
  const [edit, setEdit] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = products.filter((p) => words.every((w) => p.name.toLowerCase().includes(w)));
  const groups = new Map<string, P[]>();
  for (const p of list) groups.set(p.group, [...(groups.get(p.group) ?? []), p]);
  const isLow = (p: P) => p.track && p.stock <= p.min;
  const [open, setOpen] = useState<string[]>([]);

  const item = (p: P) => (
    <li key={p.id} className="p-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-semibold text-heading">{p.label || p.name}</p>
          <p className="text-xs text-muted">HPP {rp(p.cost)}{p.unit ? `/${p.unit}` : ""}{p.price ? ` · jual ${rp(p.price)} · untung ` : ""}{p.price ? <b className={p.price - p.cost >= 0 ? "text-success" : "text-danger"}>{rp(p.price - p.cost)}</b> : null}</p>
          {p.track && <p className="hidden text-xs text-muted sm:block">Nilai stok {rp(Math.max(0, p.stock) * p.cost)}{p.price ? ` · potensi untung ${rp(Math.max(0, p.stock) * (p.price - p.cost))}` : ""}</p>}
        </div>
        {p.track ? (
          <span className={`rounded-full px-2.5 py-1 text-sm font-extrabold ${p.stock <= 0 ? "bg-danger text-white" : isLow(p) ? "bg-gold text-heading" : "bg-paper text-heading"}`}>{qtyLabel(p.stock)}</span>
        ) : (
          <span className="text-xs text-muted">tidak dipantau</span>
        )}
        <button type="button" onClick={() => setEdit(edit === p.id ? null : p.id)} className="btn-ghost px-3 py-1.5 text-xs">{p.track ? "Sesuaikan" : "Pantau"}</button>
      </div>
      {edit === p.id && <AdjustForm p={p} onDone={() => setEdit(null)} />}
    </li>
  );

  return (
    <div className="card mt-5 overflow-hidden">
      {products.length > 8 && <div className="border-b border-line p-3"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari barang atau ukuran, mis. jersey M" aria-label="Cari stok" className="input" /></div>}
      {!list.length && <p className="p-4 text-sm text-muted">Tidak ada barang yang cocok.</p>}
      <ul className="divide-y divide-line">
        {[...groups].map(([id, rows]) => {
          if (!rows[0].label) return item(rows[0]);
          // Saat mencari, hasilnya langsung terbuka.
          const shown = words.length > 0 || open.includes(id);
          const total = rows.reduce((n, p) => n + (p.track ? p.stock : 0), 0);
          const out = rows.filter((p) => p.track && p.stock <= 0).length;
          const low = rows.filter(isLow).length - out;
          return (
            <li key={id}>
              <button type="button" aria-expanded={shown} onClick={() => setOpen(open.includes(id) ? open.filter((x) => x !== id) : [...open, id])} className="flex w-full items-center gap-3 p-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm font-bold text-heading">{rows[0].groupName}</span>
                  <span className="block text-xs text-muted">{rows.length} varian · stok {qtyLabel(total)}{out > 0 && <b className="text-danger"> · {out} habis</b>}{low > 0 && <b className="text-danger"> · {low} menipis</b>}</span>
                </span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition ${shown ? "rotate-180" : ""}`} />
              </button>
              {shown && <ul className="divide-y divide-line border-t border-line bg-paper/40 pl-3">{rows.map(item)}</ul>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AdjustForm({ p, onDone }: { p: P; onDone: () => void }) {
  const [state, action] = useActionState(adjustStock, undefined);
  useEffect(() => {
    if (state?.message) onDone();
  }, [state, onDone]);
  return (
    <form action={action} className="mt-3 grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
      <input type="hidden" name="id" value={p.id} />
      <div>
        <label className="label text-xs" htmlFor={`r-${p.id}`}>Stok sebenarnya</label>
        <input id={`r-${p.id}`} name="real" inputMode="decimal" defaultValue={p.track ? String(p.stock) : ""} required className="input bg-white" />
      </div>
      <div>
        <label className="label text-xs" htmlFor={`n-${p.id}`}>Alasan (opsional)</label>
        <input id={`n-${p.id}`} name="note" maxLength={200} placeholder="mis. hitung ulang, rusak, hilang" className="input bg-white" />
      </div>
      <SubmitButton className="btn-primary">Simpan</SubmitButton>
      <div className="sm:col-span-3"><FormMessage state={state} /></div>
      <p className="text-[11px] text-muted sm:col-span-3">Penyesuaian tidak mengubah uang. Untuk barang yang Anda beli, pakai &quot;Belanja stok&quot; supaya uang keluarnya tercatat.</p>
    </form>
  );
}
