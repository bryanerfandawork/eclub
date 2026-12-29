"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { qtyLabel, type ShopProduct } from "@/lib/shop";
import { variantKey } from "@/lib/variants";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

/** Pilihan pertama (mis. warna) menyaring pilihan terakhir (mis. ukuran). Dipakai juga oleh isi paket (bundle-picker). */
export function useHeads<T extends { variant_values?: string[] }>(options: { name: string; values: string[] }[], all: T[], ok: (v: T) => boolean) {
  const heads = options.slice(0, -1);
  const [sel, setSel] = useState<string[]>(() => ((all.find(ok) ?? all[0])?.variant_values ?? []).slice(0, -1));
  const match = (vals: string[], upto: number) => all.some((v) => vals.slice(0, upto).every((x, i) => v.variant_values?.[i] === x));
  const choose = (i: number, val: string) => {
    const next = [...sel.slice(0, i), val];
    // Pilihan sesudahnya disesuaikan supaya selalu ada barangnya.
    for (let j = i + 1; j < heads.length; j++) next[j] = sel[j] && match([...next.slice(0, j), sel[j]], j + 1) ? sel[j] : (heads[j].values.find((x) => match([...next.slice(0, j), x], j + 1)) ?? "");
    setSel(next);
  };
  const shown = all.filter((v) => variantKey((v.variant_values ?? []).slice(0, -1)) === variantKey(sel));
  return { heads, sel, choose, shown, valuesOf: (i: number) => heads[i].values.filter((v) => match([...sel.slice(0, i), v], i + 1)) };
}

/**
 * Pilih ukuran / varian, dipakai di Kasir dan etalase. Pilihan pertama (mis. warna) jadi saringan, pilihan terakhir langsung menambah barang.
 * strict = varian yang stoknya habis tidak bisa dipilih (etalase). Di Kasir tetap bisa, karena barangnya ada di depan mata.
 */
export function VariantPicker({ product, qtyOf, onAdd, priceOf = (p) => p.price, strict, accent }: { product: ShopProduct; qtyOf: (id: string) => number; onAdd: (v: ShopProduct, n: number) => void; priceOf?: (v: ShopProduct) => number; strict?: boolean; accent?: string }) {
  const options = product.options ?? [];
  const all = (product.variants ?? []).filter((v) => v.available);
  const last = options[options.length - 1];
  const out = (v: ShopProduct) => !!v.track_stock && Number(v.stock ?? 0) <= 0;
  const ok = (v: ShopProduct) => !strict || !out(v);
  const { heads, sel, choose, shown, valuesOf } = useHeads(options, all, ok);
  const samePrice = all.every((v) => priceOf(v) === priceOf(all[0]));
  if (!last || !all.length) return <p className="rounded-xl bg-paper p-3 text-sm text-muted">Belum ada varian yang dijual.</p>;
  return (
    <div className="space-y-4">
      {heads.map((o, i) => (
        <div key={o.name}>
          <p className="mb-1.5 text-sm font-bold text-heading">{o.name}</p>
          <div className="flex flex-wrap gap-2">
            {valuesOf(i).map((v) => (
              <button key={v} type="button" aria-pressed={sel[i] === v} onClick={() => choose(i, v)} className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${sel[i] === v ? "border-transparent bg-brand text-white" : "border-line bg-white text-heading"}`} style={sel[i] === v && accent ? { background: accent } : undefined}>{v}</button>
            ))}
          </div>
        </div>
      ))}
      <div>
        <p className="mb-1.5 text-sm font-bold text-heading">{last.name} <span className="font-normal text-muted">· ketuk untuk menambah</span></p>
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {shown.map((v) => {
            const n = qtyOf(v.id);
            const off = !ok(v);
            return (
              <li key={v.id} className="flex items-center">
                <button type="button" disabled={off} onClick={() => onAdd(v, 1)} className="flex min-h-12 min-w-0 flex-1 items-center gap-2 px-3 text-left disabled:opacity-50">
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-heading">{v.variant_values?.[options.length - 1]}</span>{v.track_stock && <span className={`text-[11px] ${out(v) ? "font-bold text-danger" : "text-muted"}`}>{out(v) ? "Habis" : `Sisa ${qtyLabel(Number(v.stock))}`}</span>}</span>
                  {!samePrice && <span className="text-sm font-bold text-heading">{rp(priceOf(v))}</span>}
                </button>
                <span className="flex items-center gap-1 pr-2">
                  {n > 0 && <button type="button" aria-label={`Kurangi ${v.name}`} onClick={() => onAdd(v, -1)} className="grid h-10 w-10 place-items-center rounded-full bg-paper"><Minus className="h-4 w-4" /></button>}
                  {n > 0 && <b className="w-6 text-center text-sm">{qtyLabel(n)}</b>}
                  <button type="button" disabled={off} aria-label={`Tambah ${v.name}`} onClick={() => onAdd(v, 1)} className="grid h-10 w-10 place-items-center rounded-full bg-brand text-white disabled:opacity-30" style={accent ? { background: accent } : undefined}><Plus className="h-4 w-4" /></button>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
