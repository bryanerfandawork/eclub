"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Loader2, Plus, ShoppingBasket, Trash2, X } from "lucide-react";
import { buyStock } from "@/app/actions/bisnis";
import { MoneyInput } from "@/components/money-input";
import { qtyLabel } from "@/lib/shop";
import { BackLayer } from "@/lib/back-layer";

export type BuyItem = { id: string; name: string; /** Harga beli per satuan sekarang. */ cost: number; stock: number; track: boolean; min: number; unit: string | null };
/** pick = "p:<id produk>" atau "m:<id bahan>". price = per item untuk produk, total untuk bahan. */
type Line = { key: number; pick: string; qty: number; price: number };
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

/** Belanja stok produk dan bahan baku (dipakai di Stok & Produksi): bayar sekarang, bayar nanti, atau DP. */
export function BuyButton({ products, materials, pockets, defaultPocket, debtBook, label = "Belanja stok", className = "btn-primary" }: { products: BuyItem[]; materials: BuyItem[]; pockets: { id: string; label: string; book?: boolean }[]; defaultPocket: string | null; /** Buku usaha tempat utangnya dicatat. Kosong (operator) = tanpa link. */ debtBook?: string | null; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [pocket, setPocket] = useState<string>(defaultPocket && pockets.some((p) => p.id === defaultPocket) ? defaultPocket : pockets[0]?.id ?? "");
  const [later, setLater] = useState(false);
  const [supplier, setSupplier] = useState("");
  const [wa, setWa] = useState("");
  const [due, setDue] = useState("");
  const [down, setDown] = useState(0);
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }));
  const [msg, setMsg] = useState<{ error?: string; message?: string } | null>(null);
  const [busy, start] = useTransition();
  const all = [...products.map((p) => ({ ...p, pick: `p:${p.id}` })), ...materials.map((m) => ({ ...m, pick: `m:${m.id}` }))];
  const mat = (l: Line) => l.pick.startsWith("m:");
  const total = lines.reduce((n, l) => n + (mat(l) ? l.price : l.qty * l.price), 0);
  const priceOf = (pick: string, qty: number) => { const x = all.find((i) => i.pick === pick); return x ? (pick.startsWith("m:") ? Math.round(x.cost * qty) : x.cost) : 0; };
  const set = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  // Uang muka hanya dari kantong buku usaha, supaya utang dan bayarannya ada di buku yang sama.
  const payFrom = later ? pockets.filter((p) => p.book !== false) : pockets;
  const from = payFrom.some((p) => p.id === pocket) ? pocket : later ? payFrom[0]?.id ?? "" : pocket;
  const show = () => {
    setMsg(null);
    if (!lines.length) {
      const low = all.filter((p) => p.track && p.min > 0 && p.stock <= p.min);
      setLines(low.length ? low.map((p, i) => { const qty = Math.max(1, Math.ceil(p.min * 2 - p.stock)); return { key: i, pick: p.pick, qty, price: priceOf(p.pick, qty) }; }) : [{ key: 0, pick: "", qty: 1, price: 0 }]);
    }
    setOpen(true);
  };
  const reset = () => { setOpen(false); setLines([]); setMsg(null); setLater(false); setSupplier(""); setWa(""); setDue(""); setDown(0); setNote(""); };
  const save = () =>
    start(async () =>
      setMsg(
        await buyStock({
          items: lines.filter((l) => l.pick.startsWith("p:")).map((l) => ({ id: l.pick.slice(2), qty: l.qty, cost: l.price })),
          materials: lines.filter(mat).map((l) => ({ id: l.pick.slice(2), qty: l.qty, total: l.price })),
          note,
          date,
          pocketId: from || null,
          later: later ? { supplier, wa, due, down } : null,
        }),
      ),
    );
  const tab = (on: boolean) => `rounded-xl py-2 text-sm font-semibold ${on ? "bg-white text-heading shadow-soft" : "text-muted"}`;
  return (
    <>
      <button type="button" onClick={show} disabled={!all.length} className={`${className} disabled:opacity-50`}><ShoppingBasket className="h-4 w-4" /> {label}</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center" onClick={() => setOpen(false)}>
          <BackLayer onBack={() => setOpen(false)} />
          <div onClick={(e) => e.stopPropagation()} className="max-h-[92dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-5 text-left sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-heading">{label}</h2>
              <button type="button" onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
            </div>
            {msg?.message ? (
              <div className="py-6 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success/15 text-success"><Check className="h-8 w-8" /></span>
                <p className="mt-3 font-bold text-heading">{msg.message}</p>
                <button type="button" onClick={reset} className="btn-primary mt-4">Selesai</button>
              </div>
            ) : (
              <div className="space-y-3">
                {lines.map((l) => (
                  <div key={l.key} className="rounded-xl border border-line p-3">
                    <div className="flex gap-2">
                      <select value={l.pick} onChange={(e) => set(l.key, { pick: e.target.value, price: priceOf(e.target.value, l.qty) })} className="input min-w-0 flex-1" aria-label="Barang">
                        <option value="">Pilih barang…</option>
                        {products.length > 0 && <optgroup label="Produk">{products.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.name}{p.track ? ` (sisa ${qtyLabel(p.stock)})` : ""}</option>)}</optgroup>}
                        {materials.length > 0 && <optgroup label="Bahan baku">{materials.map((p) => <option key={p.id} value={`m:${p.id}`}>{p.name}{p.track ? ` (sisa ${qtyLabel(p.stock)} ${p.unit ?? ""})` : ""}</option>)}</optgroup>}
                      </select>
                      <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="grid w-10 shrink-0 place-items-center rounded-xl bg-paper text-danger" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div>
                        <p className="label text-xs">Jumlah{mat(l) ? ` (${all.find((x) => x.pick === l.pick)?.unit ?? "pcs"})` : ""}</p>
                        <input defaultValue={l.qty || ""} onChange={(e) => set(l.key, { qty: Number(e.target.value.replace(",", ".")) || 0 })} inputMode="decimal" className="input" aria-label="Jumlah" />
                      </div>
                      <div>
                        <p className="label text-xs">{mat(l) ? "Harga semuanya" : "Harga beli / item"}</p>
                        <MoneyInput key={`${l.key}-${l.pick}`} name="c" defaultValue={l.price} onValue={(n) => set(l.key, { price: n })} />
                      </div>
                    </div>
                  </div>
                ))}
                <button type="button" onClick={() => setLines((ls) => [...ls, { key: Date.now() + Math.random(), pick: "", qty: 1, price: 0 }])} className="btn-ghost w-full text-sm"><Plus className="h-4 w-4" /> Tambah barang</button>

                <div className="grid grid-cols-2 gap-1 rounded-2xl bg-paper p-1">
                  <button type="button" onClick={() => setLater(false)} className={tab(!later)}>💵 Bayar sekarang</button>
                  <button type="button" onClick={() => setLater(true)} className={tab(later)}>🧾 Bayar nanti</button>
                </div>
                {later && (
                  <div className="space-y-2 rounded-2xl border border-gold/50 bg-gold-soft/30 p-3">
                    <input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Nama supplier, misal: Bu Sri" maxLength={60} className="input" />
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-xs text-muted">Dibayar paling lambat<input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="input mt-1" /></label>
                      <label className="text-xs text-muted">WA supplier (opsional)<input value={wa} onChange={(e) => setWa(e.target.value)} inputMode="tel" placeholder="08…" className="input mt-1" /></label>
                    </div>
                    <div>
                      <p className="text-xs text-muted">Sudah bayar uang muka? (opsional)</p>
                      <MoneyInput name="down" defaultValue={down} onValue={setDown} />
                    </div>
                    <p className="text-xs text-muted">Stok langsung bertambah. Sisa {rp(Math.max(0, total - down))} masuk ke {debtBook ? <Link href={`/keuangan/tagihan?b=${debtBook}`} className="font-semibold text-brand">Tagihan & Piutang</Link> : "Tagihan & Piutang"}, dan biayanya baru dihitung saat dibayar.</p>
                  </div>
                )}
                {(!later || down > 0) && (
                  <div>
                    <p className="label">{later ? "Uang muka dari" : "Dibayar dari"}</p>
                    <select value={from} onChange={(e) => setPocket(e.target.value)} className="input" aria-label="Kantong">
                      {payFrom.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                      {!later && <option value="">Jangan catat ke Keuangan (stok lama / titipan)</option>}
                    </select>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={later ? "Catatan (opsional)" : "Toko / supplier (opsional)"} maxLength={80} className="input" />
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" aria-label="Tanggal belanja" />
                </div>
                <div className="flex items-center justify-between rounded-xl bg-paper px-3 py-2">
                  <span className="text-sm text-muted">Total belanja</span>
                  <span className="text-xl font-extrabold text-heading">{rp(total)}</span>
                </div>
                {msg?.error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{msg.error}</p>}
                <button type="button" disabled={busy || !lines.some((l) => l.pick && l.qty > 0)} onClick={save} className="btn-primary w-full py-3 disabled:opacity-50">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Simpan belanja
                </button>
                <p className="text-center text-[11px] text-muted">Modal produk dihitung rata-rata, harga bahan mengikuti belanja terakhir. HPP ikut berubah sendiri.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
