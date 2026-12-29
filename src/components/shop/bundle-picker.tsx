"use client";

import { Check, X } from "lucide-react";
import { pickFor, pickQty, type BundleItem } from "@/lib/bundles";
import { qtyLabel, type BundleChoice, type BundlePart, type ShopProduct } from "@/lib/shop";
import { useHeads } from "@/components/shop/variant-picker";

/**
 * Pilih ukuran atau varian tiap isi paket (SQL 155). Dipakai di toko online, Kasir, dan Pesanan.
 * strict = ukuran yang habis tidak bisa dipilih (toko online). Di Kasir tetap bisa, karena barangnya ada di depan mata.
 */
export function BundlePicker({ product, pick, onChange, strict, accent }: { product: Pick<ShopProduct, "parts">; pick: BundleItem[]; onChange: (pick: BundleItem[]) => void; strict?: boolean; accent?: string }) {
  const parts = product.parts ?? [];
  const fixed = parts.filter((x) => !x.choices);
  return (
    <div className="space-y-5">
      {parts.filter((x) => x.choices).map((x) => (
        <PartPicker key={x.id} part={x} mine={pickFor(x, pick)} strict={strict} accent={accent} onChange={(l) => onChange([...pick.filter((k) => !x.choices!.some((c) => c.id === k.id)), ...l])} />
      ))}
      {fixed.length > 0 && <p className="text-xs text-muted">Sudah termasuk: {fixed.map((x) => `${qtyLabel(Number(x.qty))}x ${x.name}`).join(", ")}</p>}
    </div>
  );
}

function PartPicker({ part, mine, onChange, strict, accent }: { part: BundlePart; mine: BundleItem[]; onChange: (l: BundleItem[]) => void; strict?: boolean; accent?: string }) {
  const need = Number(part.qty);
  const got = pickQty(mine);
  const options = part.options ?? [];
  const all = part.choices ?? [];
  const has = (c: BundleChoice) => mine.find((k) => k.id === c.id)?.qty ?? 0;
  const left = (c: BundleChoice) => (c.track_stock ? c.stock - has(c) : Infinity);
  const { heads, sel, choose, shown, valuesOf } = useHeads(options, all, (c) => !strict || left(c) > 0);
  const on = accent ? { background: accent } : undefined;
  const last = options[options.length - 1];
  const tap = (c: BundleChoice) => {
    if (need === 1) return onChange([{ id: c.id, qty: 1 }]);
    if (got < need) onChange(has(c) ? mine.map((k) => (k.id === c.id ? { ...k, qty: k.qty + 1 } : k)) : [...mine, { id: c.id, qty: 1 }]);
  };
  const drop = (id: string) => onChange(mine.flatMap((k) => (k.id !== id ? [k] : k.qty > 1 ? [{ ...k, qty: k.qty - 1 }] : [])));
  return (
    <section>
      <p className="flex items-start justify-between gap-2 text-sm font-bold text-heading">
        <span className="min-w-0 break-words">{need > 1 && `${qtyLabel(need)}x `}{part.name}</span>
        {got === need ? <span className="flex shrink-0 items-center gap-1 text-xs text-success"><Check className="h-3.5 w-3.5" /> Lengkap</span> : <span className="shrink-0 text-xs font-semibold text-muted">{need > 1 ? `Dipilih ${got} dari ${qtyLabel(need)}` : "Pilih satu"}</span>}
      </p>
      {heads.map((o, i) => (
        <div key={o.name} className="mt-2">
          <p className="mb-1 text-xs text-muted">{o.name}</p>
          <div className="flex flex-wrap gap-2">
            {valuesOf(i).map((v) => <button key={v} type="button" aria-pressed={sel[i] === v} onClick={() => choose(i, v)} className={`min-h-10 rounded-full border px-3.5 text-sm font-semibold ${sel[i] === v ? "border-heading bg-paper text-heading" : "border-line bg-white text-muted"}`}>{v}</button>)}
          </div>
        </div>
      ))}
      <p className="mb-1 mt-2 text-xs text-muted">{last?.name ?? "Pilihan"}</p>
      <div className="flex flex-wrap gap-2">
        {shown.map((c) => {
          const n = has(c);
          const out = c.track_stock && c.stock <= 0;
          const off = need === 1 ? !!strict && out : got >= need || (!!strict && left(c) <= 0);
          return (
            <button key={c.id} type="button" aria-pressed={n > 0} disabled={off && !n} aria-disabled={off} onClick={() => !off && tap(c)} className={`min-h-11 rounded-2xl border px-3.5 py-1 text-sm font-semibold leading-tight disabled:opacity-40 ${n ? "border-transparent bg-brand text-white" : "border-line bg-white text-heading"}`} style={n ? on : undefined}>
              {c.variant_values[options.length - 1] ?? c.name}{n > 1 && ` x${n}`}
              {c.track_stock && <span className={`block text-[10px] font-normal ${n ? "text-white/80" : out ? "text-danger" : "text-muted"}`}>{out ? "Habis" : `Sisa ${qtyLabel(c.stock)}`}</span>}
            </button>
          );
        })}
      </div>
      {need > 1 && mine.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {mine.map((k) => {
            const c = all.find((x) => x.id === k.id);
            return <button key={k.id} type="button" onClick={() => drop(k.id)} aria-label={`Kurangi ${c?.name}`} className="flex min-h-9 items-center gap-1 rounded-full bg-paper px-3 text-xs font-semibold text-heading">{k.qty}x {c?.variant_values.join(" / ")} <X className="h-3.5 w-3.5 text-danger" /></button>;
          })}
        </div>
      )}
    </section>
  );
}
