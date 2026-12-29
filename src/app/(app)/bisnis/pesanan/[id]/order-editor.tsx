"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { Minus, Plus, Trash2 } from "lucide-react";
import { saveOrderItems } from "@/app/actions/shop";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { BundlePicker } from "@/components/shop/bundle-picker";
import { autoPick, needsPick, pickOk, pickWord, pickedParts, type BundleItem } from "@/lib/bundles";
import { ITEM_NOTE_MAX, partsText, type BundlePart, type OrderItem, type ShopOrder } from "@/lib/shop";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
type P = { id: string; name: string; price: number; /** Hanya paket yang ukurannya harus dipilih (SQL 155). */ parts?: BundlePart[] };

export function OrderEditor({ order, products, locked, notes }: { order: ShopOrder; products: P[]; locked: boolean; /** SQL 144: catatan per barang. */ notes: boolean }) {
  const [state, action] = useActionState(saveOrderItems, undefined);
  const [items, setItems] = useState<OrderItem[]>(order.items);
  const [discount, setDiscount] = useState(order.discount);
  const [adding, setAdding] = useState("");
  /** Memilih ukuran isi paket: baris yang diganti, atau -1 = barang baru. */
  const [sizing, setSizing] = useState<{ row: number; p: P; pick: BundleItem[] } | null>(null);
  const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
  const total = Math.max(0, subtotal - discount);
  const dirty = JSON.stringify(items) !== JSON.stringify(order.items) || discount !== order.discount;
  const set = (i: number, patch: Partial<OrderItem>) => setItems((l) => l.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  return (
    <form action={action} className="card p-5">
      <input type="hidden" name="id" value={order.id} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <input type="hidden" name="discount" value={discount} />
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-heading">Isi pesanan</h2>
        {locked && <span className="text-xs text-muted">Sudah selesai</span>}
      </div>
      <ul className="mt-3 divide-y divide-line">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              {locked ? <p className="truncate text-sm font-semibold text-heading">{it.name}</p> : <input value={it.name} onChange={(e) => set(i, { name: e.target.value })} className="w-full bg-transparent text-sm font-semibold text-heading outline-none" />}
              {!!it.parts?.length && <p className="text-xs text-muted">Isi per paket: {partsText(it.parts)}</p>}
              {!locked && it.parts?.some((x) => x.of) && products.some((p) => p.id === it.id && p.parts) && <button type="button" onClick={() => { const p = products.find((x) => x.id === it.id)!; setSizing({ row: i, p, pick: it.parts!.filter((x) => x.of).map((x) => ({ id: x.id, qty: Number(x.qty) })) }); }} className="min-h-8 text-xs font-semibold text-brand">Ganti ukuran</button>}
              {locked ? it.note && <p className="whitespace-pre-line rounded-lg bg-gold-soft/50 px-2 py-1 text-xs text-heading">📝 {it.note}</p> : notes && <textarea value={it.note ?? ""} onChange={(e) => set(i, { note: e.target.value })} rows={Math.min(5, Math.max(1, (it.note ?? "").split("\n").length))} maxLength={ITEM_NOTE_MAX} placeholder="Catatan barang, mis. nomor 10, Budi" className="my-1 w-full rounded-lg border border-line bg-paper px-2 py-1 text-xs outline-none focus:border-gold" aria-label={`Catatan ${it.name}`} />}
              <div className="flex items-center gap-1 text-xs text-muted">
                Rp {locked ? it.price.toLocaleString("id-ID") : <input inputMode="numeric" value={it.price ? it.price.toLocaleString("id-ID") : ""} onChange={(e) => set(i, { price: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })} className="w-24 rounded border border-transparent bg-transparent px-1 outline-none focus:border-line" />}
              </div>
            </div>
            {locked ? (
              <span className="text-sm text-muted">{it.qty}x</span>
            ) : (
              <div className="flex items-center rounded-full border border-line">
                <button type="button" onClick={() => (it.qty > 1 ? set(i, { qty: it.qty - 1 }) : setItems((l) => l.filter((_, k) => k !== i)))} className="grid h-8 w-8 place-items-center text-muted hover:text-heading" aria-label="Kurangi">{it.qty > 1 ? <Minus className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5 text-danger" />}</button>
                <span className="w-7 text-center text-sm font-bold">{it.qty}</span>
                <button type="button" onClick={() => set(i, { qty: it.qty + 1 })} className="grid h-8 w-8 place-items-center text-muted hover:text-heading" aria-label="Tambah"><Plus className="h-3.5 w-3.5" /></button>
              </div>
            )}
            <span className="w-24 text-right text-sm font-bold text-heading">{rp(it.price * it.qty)}</span>
          </li>
        ))}
      </ul>
      {!locked && (
        <div className="mt-2 flex gap-2">
          <select value={adding} onChange={(e) => setAdding(e.target.value)} className="input flex-1 py-2 text-sm">
            <option value="">+ Tambah item…</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name} · {rp(p.price)}</option>)}
            <option value="manual">Item lain (ketik sendiri)</option>
          </select>
          <button
            type="button"
            disabled={!adding}
            onClick={() => {
              const p = products.find((x) => x.id === adding);
              if (p?.parts) return setSizing({ row: -1, p, pick: autoPick(p) });
              setItems((l) => [...l, p ? { id: p.id, name: p.name, price: p.price, qty: 1 } : { id: "manual", name: "Item tambahan", price: 0, qty: 1 }]);
              setAdding("");
            }}
            className="btn-ghost"
          >
            Tambah
          </button>
        </div>
      )}
      {sizing && (
        <div className="mt-3 rounded-2xl border border-gold/50 p-3">
          <p className="mb-3 font-bold text-heading">{sizing.p.name}</p>
          <BundlePicker product={sizing.p} pick={sizing.pick} onChange={(pick) => setSizing({ ...sizing, pick })} />
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              disabled={!pickOk(sizing.p, sizing.pick)}
              onClick={() => {
                const parts = pickedParts(sizing.p, sizing.pick);
                if (sizing.row >= 0) set(sizing.row, { parts });
                else setItems((l) => [...l, { id: sizing.p.id, name: sizing.p.name, price: sizing.p.price, qty: 1, parts }]);
                setSizing(null);
                setAdding("");
              }}
              className="btn-primary flex-1 disabled:opacity-50"
            >
              {pickOk(sizing.p, sizing.pick) ? "Pakai pilihan ini" : `Pilih ${pickWord(sizing.p, sizing.pick)} dulu`}
            </button>
            <button type="button" onClick={() => setSizing(null)} className="btn-ghost">Tutup</button>
          </div>
        </div>
      )}
      <div className="mt-4 space-y-1.5 rounded-xl bg-paper p-4 text-sm">
        <div className="flex justify-between"><span className="text-muted">Subtotal</span><span>{rp(subtotal)}</span></div>
        <div className="flex items-center justify-between">
          <span className="text-muted">Diskon{order.discount_pct > 0 ? ` member (${order.discount_pct}%)` : ""}</span>
          {locked ? <span>-{rp(discount)}</span> : (
            <span className="flex items-center gap-1">-Rp<input inputMode="numeric" value={discount ? discount.toLocaleString("id-ID") : ""} placeholder="0" onChange={(e) => setDiscount(Number(e.target.value.replace(/[^\d]/g, "")) || 0)} className="w-24 rounded-lg border border-line bg-white px-2 py-1 text-right outline-none" /></span>
          )}
        </div>
        <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold text-heading"><span>Total</span><span>{rp(total)}</span></div>
      </div>
      {!locked && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-semibold text-muted">Ubah data pembeli</summary>
          <div className="mt-2 space-y-2">
            <input name="buyer_name" defaultValue={order.buyer_name} className="input" placeholder="Nama pembeli" />
            <input name="buyer_address" defaultValue={order.buyer_address ?? ""} className="input" placeholder="Alamat" />
            <input name="note" defaultValue={order.note ?? ""} className="input" placeholder="Catatan" />
          </div>
        </details>
      )}
      {!locked && (
        <>
          {/* data pembeli tetap terkirim walau bagian "Ubah data pembeli" tertutup */}
          <div className="mt-3"><FormMessage state={state} /></div>
          <SubmitButton className={`btn-primary mt-3 w-full ${dirty ? "" : "opacity-60"}`}>Simpan perubahan pesanan</SubmitButton>
        </>
      )}
    </form>
  );
}
