"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Loader2, MessageCircle } from "lucide-react";
import { MoneyInput } from "@/components/money-input";
import { PayFields, type PayDraft, type PayValue, type PocketOpt } from "@/components/shop/pay-fields";
import { ReceiptActions, ReceiptPreview } from "@/components/shop/receipt-actions";
import { sell, type SaleBrief } from "@/app/actions/pos";
import { OrderTask } from "@/components/shop/order-task";
import type { AiState } from "@/components/shop/ai-write";
import { receiptOf, type ReceiptShop } from "@/lib/receipt";
import type { PayMethod } from "@/lib/shift";
import { BuyerFix } from "@/components/shop/buyer-fix";
import { localWa } from "@/lib/shop";
import type { CartLine } from "@/app/actions/bisnis";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const REF = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
type Mode = "now" | "later" | "wa";

/** Data yang dibutuhkan Kasir untuk checkout. */
export type PosSetup = { methods: PayMethod[]; receipt: ReceiptShop; paper: 58 | 80 };
export type Buyer = { customerId: string | null; memberId: string | null; name: string; wa: string };
/** Isian layar Bayar. Disimpan di Pos supaya tidak hilang saat kembali satu langkah. */
export type PayForm = { ref: string; mode: Mode; address: string; ship: number; down: number; due: string; note: string; pay: PayDraft | null };
/** ref = kode tetap untuk satu transaksi: menekan Simpan dua kali tidak membuat transaksi dobel. */
export const newForm = (): PayForm => ({ ref: REF(), mode: "now", address: "", ship: 0, down: 0, due: "", note: "", pay: null });

/** Checkout: bayar di tempat, bayar nanti / DP, atau tagihan dikirim ke WhatsApp pembeli. */
export function Checkout({ total, items, extra, buyer, form: f, setForm, setup, owner, pockets, onEditBuyer, onDone }: { total: number; items: CartLine[]; extra: number; buyer: Buyer; form: PayForm; setForm: React.Dispatch<React.SetStateAction<PayForm>>; setup: PosSetup; owner: boolean; pockets: PocketOpt[]; onEditBuyer: () => void; onDone: (s: SaleBrief) => void }) {
  const [pay, setPay] = useState<PayValue | null>(null);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const set = (x: Partial<PayForm>) => setForm((o) => ({ ...o, ...x }));
  const { mode, ship, down } = f;
  const pill = (k: Mode) => `rounded-xl px-1 py-2 text-xs font-semibold ${mode === k ? "bg-white text-heading shadow-soft" : "text-muted"}`;
  const needPay = mode === "now" ? total > 0 : mode === "later" && down > 0;
  const blocked = !items.length || (needPay && !pay?.ok) || (mode === "later" && down >= total);
  const save = () =>
    start(async () => {
      setErr("");
      const lines = mode === "wa" && ship > 0 ? [...items, { id: null, name: "Ongkos kirim", price: ship, qty: 1 }] : items;
      const r = await sell({ ref: f.ref, mode: mode === "wa" ? "wa" : "counter", items: lines, customerId: buyer.customerId, memberId: buyer.memberId, name: buyer.name, wa: buyer.wa, address: f.address, note: f.note, extra, given: mode === "now" ? pay?.given : null, pays: needPay ? pay?.pays ?? [] : [], credit: mode === "later" ? { due: f.due } : null });
      if (r.sale) onDone(r.sale);
      else setErr(r.error ?? "Belum tersimpan. Coba lagi.");
    });
  return (
    <section className="card space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-xs text-muted">Total belanja</p><p className="text-3xl font-extrabold text-brand">{rp(total)}</p></div>
        <button type="button" onClick={onEditBuyer} className="min-w-0 max-w-[55%] rounded-xl bg-paper px-3 py-2 text-right text-xs text-muted"><b className="block truncate text-sm text-heading">{buyer.name}</b>{buyer.wa} · <span className="font-semibold text-brand">ubah</span></button>
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-paper p-1">
        <button type="button" onClick={() => set({ mode: "now", pay: null })} className={pill("now")}>💵 Bayar sekarang</button>
        <button type="button" onClick={() => set({ mode: "wa", pay: null })} className={pill("wa")}>💬 Online via WA</button>
        <button type="button" onClick={() => set({ mode: "later", pay: null })} className={pill("later")}>🧾 Bayar nanti / DP</button>
      </div>
      {mode === "wa" && (
        <>
          <textarea value={f.address} onChange={(e) => set({ address: e.target.value })} rows={2} maxLength={400} placeholder="Alamat kirim (opsional)" className="input" aria-label="Alamat kirim" />
          <div><p className="label">Ongkos kirim (opsional)</p><MoneyInput name="ship" defaultValue={ship} onValue={(n) => set({ ship: n })} /></div>
          <p className="rounded-xl bg-paper px-3 py-2 text-xs text-muted">Tagihan <b className="text-heading">{rp(total + ship)}</b> dikirim ke WhatsApp pembeli bersama cara bayarnya. Pesanan masuk ke menu Pesanan. Stok dan uang tercatat setelah Anda menandainya selesai.</p>
        </>
      )}
      {mode === "later" && (
        <div className="grid grid-cols-2 gap-2">
          <div><p className="text-xs text-muted">Uang muka (opsional)</p><MoneyInput name="down" defaultValue={down} onValue={(n) => set({ down: n })} /></div>
          <label className="text-xs text-muted">Dibayar paling lambat<input type="date" value={f.due} onChange={(e) => set({ due: e.target.value })} className="input" /></label>
          <p className="col-span-2 text-xs text-muted">Sisa <b className="text-heading">{rp(Math.max(0, total - down))}</b> masuk ke Tagihan &amp; Piutang usaha dan diingatkan saat jatuh tempo.</p>
        </div>
      )}
      {needPay && <PayFields key={mode} total={mode === "later" ? down : total} methods={setup.methods} pockets={pockets} owner={owner} init={f.pay} onDraft={(pay) => set({ pay })} onChange={setPay} showGiven={mode === "now"} />}
      <input value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="Catatan untuk seluruh pesanan (opsional)" maxLength={400} className="input" aria-label="Catatan" />
      {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{err}</p>}
      {mode === "later" && down >= total && down > 0 && <p className="text-center text-xs font-semibold text-danger">Uang muka sudah sama dengan total. Pilih Bayar sekarang saja.</p>}
      <button type="button" disabled={busy || blocked} onClick={save} className="btn-primary w-full py-3 text-base disabled:opacity-50">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : mode === "wa" ? <MessageCircle className="h-5 w-5" /> : <Check className="h-5 w-5" />} {mode === "wa" ? "Buat tagihan" : mode === "later" ? "Simpan, bayar nanti" : `Terima ${rp(total)}`}
      </button>
    </section>
  );
}

/** Layar setelah checkout: nota WhatsApp, cetak, lalu transaksi berikutnya. */
export function SaleDone({ sale, note, address, setup, owner, task, onFix, onNew }: { sale: SaleBrief; note: string; address: string; setup: PosSetup; owner: boolean; /** null = SQL 144 belum dijalankan. */ task: { ai: AiState; onOpen: (open: boolean) => void } | null; /** Nama / nomor dibetulkan dari layar ini. */ onFix: { open: (v: boolean) => void; saved: (name: string, wa: string) => void }; onNew: () => void }) {
  const online = sale.status !== "done";
  const data = receiptOf(sale, setup.receipt, setup.methods.filter((m) => m.kind !== "cash"));
  const cash = sale.pays.filter((p) => p.kind === "cash").reduce((n, p) => n + p.amount, 0);
  const change = sale.paid && cash ? sale.paid - cash : 0;
  return (
    <div className="mx-auto max-w-md">
      <div className="card overflow-hidden text-center">
        <div className="bg-gradient-to-br from-success to-emerald-600 p-6 text-white">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-white/20"><Check className="h-8 w-8" /></span>
          <p className="mt-3 text-sm text-white/80">{online ? `Tagihan #${sale.code} siap dikirim` : `Transaksi #${sale.code} tersimpan`}</p>
          <p className="text-3xl font-extrabold">{rp(sale.total)}</p>
          {change > 0 && <p className="mt-1 text-lg font-bold">Kembalian {rp(change)}</p>}
        </div>
        <div className="space-y-1 p-4 text-sm text-muted">
          {sale.dup && <p className="font-semibold text-heading">Transaksi ini sudah tersimpan sebelumnya, jadi tidak dicatat dua kali.</p>}
          {online ? <p>Kirim tagihannya, lalu tandai selesai di <Link href={`/bisnis/pesanan/${sale.order_id}`} className="font-semibold text-brand">Pesanan</Link> setelah uangnya masuk.</p> : (
            <>
              {sale.pays.map((p, i) => <p key={i}>✓ {p.name} <b className="text-heading">{rp(p.amount)}</b>{p.recorded ? " masuk ke Keuangan" : ""}</p>)}
              {!!sale.unrecorded && <p className="rounded-xl bg-gold-soft px-3 py-2 text-heading">Penjualan ini sudah terekam. {rp(sale.unrecorded)} belum masuk Keuangan karena cara bayarnya belum dihubungkan. {owner ? <Link href="/bisnis/kasir/pengaturan" className="font-semibold text-brand">Hubungkan sekarang</Link> : "Pemilik sudah dikabari."}</p>}
              {sale.left > 0 && <p>🧾 Belum dibayar <b className="text-heading">{rp(sale.left)}</b>, tercatat di Tagihan &amp; Piutang.</p>}
              <p>✓ Stok berkurang{sale.cashier ? ` · kasir ${sale.cashier}` : ""}{sale.shift && sale.shift !== "Tanpa jadwal" ? ` · shift ${sale.shift}` : ""}</p>
            </>
          )}
        </div>
        <div className="space-y-3 border-t border-line p-4">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2 text-left text-sm">
            <span className="min-w-0"><b className="block truncate text-heading">{sale.name}</b><span className="text-xs text-muted">{localWa(sale.wa) || "Belum ada nomor"}</span></span>
            <BuyerFix order={{ id: sale.order_id, name: sale.name, wa: sale.wa ?? null }} label="Betulkan" onOpen={onFix.open} onSaved={onFix.saved} className="inline-flex min-h-10 shrink-0 items-center gap-1 text-xs font-semibold text-brand" />
          </div>
          <ReceiptActions data={data} wa={sale.wa} paper={setup.paper} autoPrint={!online} />
          <details className="text-left text-xs"><summary className="cursor-pointer font-semibold text-brand">Lihat nota</summary><div className="mt-2"><ReceiptPreview data={data} /></div></details>
          <button type="button" onClick={onNew} className="btn-primary w-full py-3 text-base"><Check className="h-5 w-5" /> Selesai</button>
          {task && <OrderTask order={{ id: sale.order_id, code: sale.code, name: sale.name, items: sale.items, note, address }} ai={task.ai} onOpen={task.onOpen} />}
          {!online && <Link href={`/bisnis/pesanan/${sale.order_id}`} className="block text-xs font-semibold text-muted hover:text-brand">Salah input? {owner ? "Ubah transaksi ini" : "Minta ubah ke atasan"}</Link>}
        </div>
      </div>
    </div>
  );
}
