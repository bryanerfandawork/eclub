"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { MAX_OPTIONS, MAX_VARIANTS, PRODUCT_TYPES, combos, productType, variantKey, variantLabel, type VariantOption } from "@/lib/variants";
import type { ShopProduct } from "@/lib/shop";
import { RpInput, likeBase, type Price } from "./price-fields";

export type VRow = { id?: string; values: string[]; init: number; price: number; cost: number; cost0?: number; sku: string; on: boolean; stock: string; was?: string };

export const rowsOf = (p: ShopProduct | null): VRow[] =>
  (p?.variants ?? []).map((v) => ({ id: v.id, values: v.variant_values ?? [], init: v.compare_price ?? v.price, price: v.price, cost: Number(v.cost ?? 0), cost0: Number(v.cost ?? 0), sku: v.sku ?? "", on: v.variant_on !== false, stock: v.track_stock ? String(v.stock ?? 0) : "", was: v.track_stock ? String(v.stock ?? 0) : undefined }));

/** Susun ulang baris saat pilihan berubah. Baris lama dipertahankan (id, harga, stok), termasuk saat pilihan baru ditambahkan di belakang. */
export function fitRows(rows: VRow[], options: VariantOption[], base: Price, cost: number): VRow[] {
  const all = combos(options).slice(0, MAX_VARIANTS);
  const used = new Set<VRow>();
  const exact = all.map((values) => {
    const r = rows.find((x) => !used.has(x) && variantKey(x.values) === variantKey(values));
    if (r) used.add(r);
    return r ?? null;
  });
  return all.map((values, i) => {
    const r = exact[i];
    if (r) return { ...r, values };
    const near = rows.find((x) => !used.has(x) && x.values.length && (x.values.length < values.length ? x.values.every((v, j) => v === values[j]) : x.values.length > values.length && values.every((v, j) => v === x.values[j])));
    if (near) { used.add(near); return { ...near, values }; }
    return { values, init: base.init, price: base.price, cost, sku: "", on: true, stock: "" };
  });
}

/** Baris untuk disimpan lewat shop_variants_save. Modal yang tidak diubah tidak dikirim, supaya hasil belanja stok tidak tertimpa. */
export const rowsForSave = (rows: VRow[]) => rows.map((r) => ({ id: r.id ?? "", values: r.values, price: r.price, compare: r.init > r.price ? r.init : null, cost: r.id && r.cost === r.cost0 ? null : r.cost, sku: r.sku, on: r.on, stock: r.stock.replace(",", ".").replace(/[^\d.-]/g, ""), was: r.was ?? null }));

export function TypeSelect({ value, onChange, id = "ptype" }: { value: string; onChange: (k: string) => void; id?: string }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="input bg-white">
      {PRODUCT_TYPES.map((t) => <option key={t.key} value={t.key}>{t.emoji} {t.label}</option>)}
    </select>
  );
}

const Chip = ({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`min-h-10 rounded-full border px-3 text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-heading"}`}>{children}</button>
);

/** Ketuk ukuran, warna, dan pilihan lain. Pilihan siap pakai mengikuti jenis produknya, dan selalu bisa ditambah sendiri. */
export function OptionsEditor({ type, options, onChange }: { type: string; options: VariantOption[]; onChange: (o: VariantOption[]) => void }) {
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState("");
  const presets = productType(type)?.options ?? [];
  const setOpt = (i: number, values: string[]) => onChange(options.map((o, j) => (j === i ? { ...o, values } : o)));
  const free = presets.filter((p) => !options.some((o) => o.name.toLowerCase() === p.name.toLowerCase()));
  const addOpt = (name: string) => {
    const n = name.trim().slice(0, 20);
    if (!n || options.length >= MAX_OPTIONS || options.some((o) => o.name.toLowerCase() === n.toLowerCase())) return;
    onChange([...options, { name: n, values: [] }]);
    setAdding(false);
    setCustom("");
  };
  return (
    <div className="space-y-3">
      {options.map((o, i) => {
        const preset = presets.find((p) => p.name.toLowerCase() === o.name.toLowerCase());
        const known = preset?.groups.flatMap((g) => g.values) ?? [];
        const own = o.values.filter((v) => !known.includes(v));
        // Urutan mengikuti daftar siap pakai (S, M, L, ...), lalu buatan sendiri.
        const put = (vals: string[]) => setOpt(i, [...known.filter((v) => vals.includes(v)), ...vals.filter((v) => !known.includes(v))]);
        const toggle = (v: string) => put(o.values.includes(v) ? o.values.filter((x) => x !== v) : [...o.values, v]);
        return (
          <div key={o.name} className="rounded-xl border border-line bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-heading">{o.name} {o.values.length > 0 && <span className="font-normal text-muted">· {o.values.length} dipilih</span>}</p>
              <button type="button" onClick={() => onChange(options.filter((_, j) => j !== i))} aria-label={`Hapus pilihan ${o.name}`} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:text-danger"><X className="h-4 w-4" /></button>
            </div>
            {(preset?.groups ?? []).map((g) => {
              const all = g.values.every((v) => o.values.includes(v));
              return (
                <div key={g.title} className="mt-2">
                  {(g.title || g.values.length > 3) && (
                    <p className="mb-1.5 flex items-center justify-between text-xs text-muted"><span className="font-semibold">{g.title}</span>{g.values.length > 1 && <button type="button" onClick={() => put(all ? o.values.filter((v) => !g.values.includes(v)) : [...new Set([...o.values, ...g.values])])} className="py-1 font-bold text-brand">{all ? "Lepas semua" : "Pilih semua"}</button>}</p>
                  )}
                  <div className="flex flex-wrap gap-2">{g.values.map((v) => <Chip key={v} on={o.values.includes(v)} onClick={() => toggle(v)}>{g.title === "Anak" ? v.replace(/^Anak /, "") : v}</Chip>)}</div>
                </div>
              );
            })}
            {own.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{own.map((v) => <Chip key={v} on onClick={() => toggle(v)}>{v} <X className="ml-1 inline h-3 w-3" /></Chip>)}</div>}
            <AddValue label={o.name} onAdd={(vals) => put([...o.values, ...vals.filter((v) => !o.values.some((x) => x.toLowerCase() === v.toLowerCase()))])} />
          </div>
        );
      })}
      {options.length < MAX_OPTIONS && (
        <div>
          {options.length > 0 && !adding ? (
            <button type="button" onClick={() => setAdding(true)} className="flex min-h-10 items-center gap-1 text-sm font-semibold text-brand"><Plus className="h-4 w-4" /> Tambah pilihan lain ({free.slice(0, 2).map((x) => x.name.toLowerCase()).join(", ") || "bebas"})</button>
          ) : (
            <div className="rounded-xl border border-dashed border-line bg-white p-3">
              <p className="text-xs font-semibold text-muted">Produk ini dibedakan menurut apa?</p>
              <div className="mt-2 flex flex-wrap gap-2">{free.map((p) => <Chip key={p.name} on={false} onClick={() => addOpt(p.name)}>+ {p.name}</Chip>)}</div>
              <div className="mt-2 flex gap-2">
                <input value={custom} maxLength={20} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOpt(custom); } }} placeholder="Atau tulis sendiri, mis. Motif" aria-label="Pilihan buatan sendiri" className="input min-w-0 flex-1" />
                <button type="button" disabled={!custom.trim()} onClick={() => addOpt(custom)} className="btn-ghost disabled:opacity-50">Tambah</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AddValue({ label, onAdd }: { label: string; onAdd: (v: string[]) => void }) {
  const [v, setV] = useState("");
  const add = () => {
    const vals = v.split(",").map((x) => x.replace(/\s+/g, " ").trim().slice(0, 30)).filter(Boolean);
    if (vals.length) onAdd([...new Set(vals)]);
    setV("");
  };
  return (
    <div className="mt-2 flex gap-2">
      <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder={`${label} lain, pisahkan dengan koma`} aria-label={`Tambah ${label} sendiri`} className="input min-w-0 flex-1" />
      <button type="button" disabled={!v.trim()} onClick={add} className="btn-ghost px-3 disabled:opacity-50" aria-label={`Tambah ${label}`}><Plus className="h-4 w-4" /></button>
    </div>
  );
}

/** Tabel varian: stok, harga, modal, dan aktif atau tidaknya tiap ukuran. */
export function VariantRows({ rows, onChange, base, cost, track, diff, setDiff }: { rows: VRow[]; onChange: (r: VRow[]) => void; base: Price; cost: number; track: boolean; diff: boolean; setDiff: (b: boolean) => void }) {
  const [fill, setFill] = useState("");
  const set = (i: number, x: Partial<VRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...x } : r)));
  if (!rows.length) return <p className="rounded-xl bg-paper p-3 text-sm text-muted">Ketuk dulu ukuran atau pilihan yang Anda jual.</p>;
  return (
    <div className="space-y-2">
      <label className="flex min-h-10 items-center gap-2 text-sm font-semibold text-heading">
        <input type="checkbox" checked={diff} onChange={(e) => { setDiff(e.target.checked); if (!e.target.checked) onChange(rows.map((r) => ({ ...r, init: base.init, price: base.price, cost }))); }} className="h-4 w-4 accent-brand" /> Harga atau modalnya berbeda per varian
      </label>
      {track && rows.length > 1 && (
        <div className="flex items-center gap-2 rounded-xl bg-paper p-2 text-sm">
          <span className="flex-1 pl-1 text-muted">Isi stok semuanya</span>
          <input inputMode="decimal" value={fill} onChange={(e) => setFill(e.target.value)} placeholder="0" aria-label="Stok untuk semua varian" className="input w-20 bg-white py-2 text-center" />
          <button type="button" disabled={!fill.trim()} onClick={() => { onChange(rows.map((r) => ({ ...r, stock: fill }))); setFill(""); }} className="btn-ghost bg-white disabled:opacity-50">Terapkan</button>
        </div>
      )}
      <ul className="divide-y divide-line rounded-xl border border-line bg-white">
        {rows.map((r, i) => (
          <li key={variantKey(r.values)} className={`p-3 ${r.on ? "" : "bg-paper/70"}`}>
            <div className="flex items-center gap-3">
              <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-heading"><input type="checkbox" checked={r.on} onChange={(e) => set(i, { on: e.target.checked })} className="h-4 w-4 shrink-0 accent-brand" aria-label={`Jual ${variantLabel(r.values)}`} /><span className={`truncate ${r.on ? "" : "text-muted line-through"}`}>{variantLabel(r.values)}</span></label>
              {track && <label className="flex items-center gap-2 text-xs text-muted">Stok<input inputMode="decimal" value={r.stock} placeholder="0" onChange={(e) => set(i, { stock: e.target.value })} className="input w-20 py-2 text-center text-heading" /></label>}
            </div>
            {diff && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div><p className="mb-1 text-[11px] text-muted">{base.init > base.price ? "Harga awal" : "Harga jual"}</p><RpInput label={`Harga ${variantLabel(r.values)}`} value={r.init} onChange={(init) => set(i, { init, price: likeBase(init, base) })} />{r.init > r.price && <p className="mt-1 text-[11px] font-semibold text-success">Setelah diskon Rp{r.price.toLocaleString("id-ID")}</p>}</div>
                <div><p className="mb-1 text-[11px] text-muted">Modal</p><RpInput label={`Modal ${variantLabel(r.values)}`} value={r.cost} onChange={(c) => set(i, { cost: c })} /></div>
                <input value={r.sku} maxLength={40} onChange={(e) => set(i, { sku: e.target.value })} placeholder="Kode / SKU (opsional)" aria-label={`Kode ${variantLabel(r.values)}`} className="input col-span-2" />
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-muted">{rows.length} varian. Hilangkan centang untuk varian yang sedang tidak dijual.</p>
    </div>
  );
}
