"use client";

import { useEffect, useState } from "react";
import { Minus, Package, Plus, Search, X } from "lucide-react";
import { useActionState } from "@/lib/action-state";
import { adjustStock } from "@/app/actions/bisnis";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { toast } from "@/components/toast";
import { BackLayer } from "@/lib/back-layer";
import { qtyLabel } from "@/lib/shop";

export type StockItem = { id: string; name: string; label: string; cost: number; price: number; stock: number; track: boolean; min: number; unit: string | null };
export type StockGroup = { id: string; name: string; photo: string | null; items: StockItem[] };

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const isOut = (p: StockItem) => p.track && p.stock <= 0;
const isLow = (p: StockItem) => p.track && p.stock > 0 && p.stock <= p.min;
type Tab = "semua" | "habis" | "ada";

/** Stok seperti halaman Produk: kartu bergambar, yang ada habisnya dipisah, ketuk untuk mengubah. */
export function StockGrid({ groups }: { groups: StockGroup[] }) {
  const [tab, setTab] = useState<Tab>("semua");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = groups.filter((g) => words.every((w) => g.items.some((p) => p.name.toLowerCase().includes(w))));
  const out = found.filter((g) => g.items.some(isOut));
  const have = found.filter((g) => !g.items.some(isOut));
  const sections = [
    { k: "habis" as Tab, title: "Ada yang habis", list: out, tone: "text-danger" },
    { k: "ada" as Tab, title: "Masih ada", list: have, tone: "text-heading" },
  ].filter((s) => (tab === "semua" ? s.list.length > 0 : s.k === tab));
  const current = groups.find((g) => g.id === open);

  return (
    <div className="mt-4">
      {groups.length > 6 && (
        <label className="relative mb-3 block">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari barang atau ukuran" aria-label="Cari stok" className="input pl-9" />
        </label>
      )}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 shadow-soft">
        {([["semua", "Semua", found.length], ["habis", "Habis", out.length], ["ada", "Masih ada", have.length]] as const).map(([k, t, n]) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`min-h-10 rounded-xl text-sm font-bold ${tab === k ? "bg-brand text-white" : "text-muted"}`}>{t} ({n})</button>
        ))}
      </div>
      {!found.length && <p className="card mt-4 p-4 text-sm text-muted">Tidak ada barang yang cocok.</p>}
      {sections.map((s) => (
        <section key={s.k} className="mt-4">
          <h2 className={`mb-2 font-bold ${s.tone}`}>{s.title}</h2>
          {!s.list.length && <p className="card p-4 text-sm text-muted">{s.k === "habis" ? "Tidak ada yang habis." : "Belum ada."}</p>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {s.list.map((g) => (
              <Card key={g.id} g={g} onOpen={() => setOpen(g.id)} />
            ))}
          </div>
        </section>
      ))}
      {current && <Sheet key={current.id} g={current} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Card({ g, onOpen }: { g: StockGroup; onOpen: () => void }) {
  const variants = !!g.items[0].label;
  const tracked = g.items.filter((p) => p.track);
  const total = tracked.reduce((n, p) => n + Math.max(0, p.stock), 0);
  const out = g.items.filter(isOut).length;
  const low = g.items.filter(isLow).length;
  return (
    <button type="button" onClick={onOpen} className="card flex flex-col overflow-hidden text-left">
      <span className="relative block aspect-square w-full overflow-hidden bg-paper">
        {g.photo ? <img src={g.photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : <Package className="absolute inset-0 m-auto h-8 w-8 text-line" />}
        {tracked.length > 0 && (
          <span className={`absolute bottom-2 right-2 rounded-full px-2.5 py-1 text-sm font-extrabold shadow ${total <= 0 ? "bg-danger text-white" : low && !variants ? "bg-gold text-heading" : "bg-white text-heading"}`}>{total <= 0 ? "Habis" : qtyLabel(total)}</span>
        )}
      </span>
      <span className="block flex-1 p-3">
        <span className="line-clamp-2 text-sm font-semibold text-heading">{g.name}</span>
        {variants && <span className="block text-[11px] text-muted">{g.items.length} varian</span>}
        {variants && out > 0 && <span className="block text-[11px] font-bold text-danger">{out} habis</span>}
        {low > 0 && <span className="block text-[11px] font-bold text-gold">{variants ? `${low} menipis` : "Menipis"}</span>}
        {!tracked.length && <span className="block text-[11px] text-muted">Stok belum dihitung</span>}
        <span className="mt-1 block text-xs font-bold text-brand">Ubah stok</span>
      </span>
    </button>
  );
}

/** Lembar ubah stok: tombol − / + per ukuran, sekali simpan untuk semuanya. */
function Sheet({ g, onClose }: { g: StockGroup; onClose: () => void }) {
  const [state, action] = useActionState(adjustStock, undefined);
  const [vals, setVals] = useState<Record<string, string>>({});
  useEffect(() => {
    if (state?.message) {
      toast(state.message);
      onClose();
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = (p: StockItem) => (p.track ? String(p.stock) : "");
  const value = (p: StockItem) => vals[p.id] ?? start(p);
  const changed = g.items.filter((p) => value(p) !== start(p) && value(p) !== "");
  const step = (p: StockItem, d: number) => setVals((v) => ({ ...v, [p.id]: String(Math.max(0, Math.round(((Number(value(p).replace(",", ".")) || 0) + d) * 100) / 100)) }));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <BackLayer onBack={onClose} />
      <form action={action} role="dialog" aria-label={`Ubah stok ${g.name}`} onClick={(e) => e.stopPropagation()} className="flex max-h-[92dvh] w-full max-w-lg animate-rise flex-col rounded-t-3xl bg-white sm:rounded-3xl">
        <div className="flex items-start gap-3 p-4">
          <h2 className="min-w-0 flex-1 font-bold text-heading">{g.name}<span className="block text-xs font-normal text-muted">Isi jumlah yang ada di rak sekarang.</span></h2>
          <button type="button" onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto px-4">
          {g.items.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-heading">{p.label || "Jumlah"}{p.unit && <span className="font-normal text-muted"> ({p.unit})</span>}</p>
                <p className="text-[11px] text-muted">{isOut(p) ? <b className="text-danger">Habis · </b> : isLow(p) ? <b className="text-gold">Menipis · </b> : null}modal {rp(p.cost)}{p.price ? ` · jual ${rp(p.price)}` : ""}</p>
              </div>
              <button type="button" onClick={() => step(p, -1)} aria-label={`Kurangi ${p.label || g.name}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line"><Minus className="h-4 w-4" /></button>
              <input inputMode="decimal" value={value(p)} placeholder="–" onFocus={(e) => e.target.select()} onChange={(e) => setVals((v) => ({ ...v, [p.id]: e.target.value.replace(/[^0-9.,]/g, "") }))} aria-label={`Stok ${p.label || g.name}`} className={`input w-16 shrink-0 px-1 text-center text-lg font-extrabold ${value(p) !== start(p) ? "border-brand bg-gold-soft" : ""}`} />
              <button type="button" onClick={() => step(p, 1)} aria-label={`Tambah ${p.label || g.name}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-white"><Plus className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
        <div className="space-y-2 border-t border-line p-4">
          {changed.map((p) => (
            <input key={p.id} type="hidden" name={`real:${p.id}`} value={value(p)} />
          ))}
          {changed.length > 0 && <input name="note" maxLength={200} placeholder="Alasan (boleh kosong), mis. rusak" aria-label="Alasan" className="input" />}
          <FormMessage state={state?.error ? state : undefined} />
          {changed.length > 0 ? <SubmitButton className="btn-primary w-full">Simpan {changed.length} perubahan</SubmitButton> : <button type="button" onClick={onClose} className="btn-ghost w-full">Tutup</button>}
          <p className="text-[11px] text-muted">Tidak mengubah uang. Baru beli barang? Pakai tombol Belanja stok.</p>
        </div>
      </form>
    </div>
  );
}
