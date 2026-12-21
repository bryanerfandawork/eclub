"use client";

import { useEffect, useState, useTransition } from "react";
import { useActionState } from "@/lib/action-state";
import { Check, Loader2, Plus, ShoppingBasket, Trash2, X } from "lucide-react";
import { adjustStock, restock } from "@/app/actions/bisnis";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { qtyLabel } from "@/lib/shop";

type P = { id: string; name: string; cost: number; stock: number; track: boolean; min: number; unit: string | null; price?: number };
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

export function StockTable({ products }: { products: P[] }) {
  const [edit, setEdit] = useState<string | null>(null);
  return (
    <div className="card mt-5 overflow-hidden">
      <ul className="divide-y divide-line">
        {products.map((p) => {
          const low = p.track && p.stock <= p.min;
          return (
            <li key={p.id} className="p-3">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-heading">{p.name}</p>
                  <p className="text-xs text-muted">HPP {rp(p.cost)}{p.unit ? `/${p.unit}` : ""}{p.price ? ` · jual ${rp(p.price)} · untung ` : ""}{p.price ? <b className={p.price - p.cost >= 0 ? "text-success" : "text-danger"}>{rp(p.price - p.cost)}</b> : null}{p.track ? ` · nilai stok ${rp(Math.max(0, p.stock) * p.cost)}` : ""}{p.track && p.price ? ` · potensi untung ${rp(Math.max(0, p.stock) * (p.price - p.cost))}` : ""}</p>
                </div>
                {p.track ? (
                  <span className={`rounded-full px-2.5 py-1 text-sm font-extrabold ${p.stock <= 0 ? "bg-danger text-white" : low ? "bg-gold text-heading" : "bg-paper text-heading"}`}>{qtyLabel(p.stock)}</span>
                ) : (
                  <span className="text-xs text-muted">tidak dipantau</span>
                )}
                <button type="button" onClick={() => setEdit(edit === p.id ? null : p.id)} className="btn-ghost px-3 py-1.5 text-xs">{p.track ? "Sesuaikan" : "Pantau"}</button>
              </div>
              {edit === p.id && <AdjustForm p={p} onDone={() => setEdit(null)} />}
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

type Line = { key: number; id: string; qty: number; cost: number };

export function RestockButton({ products, pockets, defaultPocket }: { products: P[]; pockets: { id: string; label: string }[]; defaultPocket: string | null }) {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [pocket, setPocket] = useState<string>(defaultPocket && pockets.some((p) => p.id === defaultPocket) ? defaultPocket : pockets[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }));
  const [msg, setMsg] = useState<{ error?: string; message?: string } | null>(null);
  const [busy, start] = useTransition();
  const total = lines.reduce((n, l) => n + l.qty * l.cost, 0);
  const addLine = (id = "") => setLines((ls) => [...ls, { key: Date.now() + Math.random(), id, qty: 1, cost: products.find((p) => p.id === id)?.cost ?? 0 }]);
  const set = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const show = () => {
    setMsg(null);
    if (!lines.length) {
      const low = products.filter((p) => p.track && p.stock <= p.min);
      setLines(low.length ? low.map((p, i) => ({ key: i, id: p.id, qty: Math.max(1, Math.ceil(p.min * 2 - p.stock)), cost: p.cost })) : [{ key: 0, id: "", qty: 1, cost: 0 }]);
    }
    setOpen(true);
  };
  return (
    <>
      <button type="button" onClick={show} disabled={!products.length} className="btn-primary disabled:opacity-50"><ShoppingBasket className="h-4 w-4" /> Belanja stok</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="max-h-[92dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-heading">Belanja stok</h2>
              <button type="button" onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
            </div>
            {msg?.message ? (
              <div className="py-6 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success/15 text-success"><Check className="h-8 w-8" /></span>
                <p className="mt-3 font-bold text-heading">{msg.message}</p>
                <button type="button" onClick={() => { setOpen(false); setLines([]); setMsg(null); }} className="btn-primary mt-4">Selesai</button>
              </div>
            ) : (
              <div className="space-y-3">
                {lines.map((l) => (
                  <div key={l.key} className="rounded-xl border border-line p-3">
                    <div className="flex gap-2">
                      <select value={l.id} onChange={(e) => set(l.key, { id: e.target.value, cost: products.find((p) => p.id === e.target.value)?.cost || l.cost })} className="input flex-1">
                        <option value="">Pilih produk…</option>
                        {products.map((p) => <option key={p.id} value={p.id}>{p.name}{p.track ? ` (sisa ${qtyLabel(p.stock)})` : ""}</option>)}
                      </select>
                      <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="grid w-10 place-items-center rounded-xl bg-paper text-danger" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div>
                        <p className="label text-xs">Jumlah</p>
                        <input value={l.qty || ""} onChange={(e) => set(l.key, { qty: Number(e.target.value.replace(",", ".")) || 0 })} inputMode="decimal" className="input" />
                      </div>
                      <div>
                        <p className="label text-xs">Harga beli / item</p>
                        <MoneyInput key={`${l.key}-${l.id}`} name="c" defaultValue={l.cost} onValue={(n) => set(l.key, { cost: n })} />
                      </div>
                    </div>
                  </div>
                ))}
                <button type="button" onClick={() => addLine()} className="btn-ghost w-full text-sm"><Plus className="h-4 w-4" /> Tambah barang</button>
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2">
                    <p className="label">Dibayar dari</p>
                    <select value={pocket} onChange={(e) => setPocket(e.target.value)} className="input">
                      {pockets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                      <option value="">Jangan catat ke Keuangan (stok lama / titipan)</option>
                    </select>
                  </div>
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Toko / supplier (opsional)" maxLength={80} className="input" />
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
                </div>
                <div className="flex items-center justify-between rounded-xl bg-paper px-3 py-2">
                  <span className="text-sm text-muted">Total belanja</span>
                  <span className="text-xl font-extrabold text-heading">{rp(total)}</span>
                </div>
                {msg?.error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{msg.error}</p>}
                <button
                  type="button"
                  disabled={busy || !lines.some((l) => l.id && l.qty > 0)}
                  onClick={() => start(async () => setMsg(await restock({ items: lines.filter((l) => l.id).map(({ id, qty, cost }) => ({ id, qty, cost })), pocketId: pocket || null, note, date })))}
                  className="btn-primary w-full py-3 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Simpan belanja
                </button>
                <p className="text-center text-[11px] text-muted">Modal per item dihitung rata-rata otomatis dari harga beli.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
