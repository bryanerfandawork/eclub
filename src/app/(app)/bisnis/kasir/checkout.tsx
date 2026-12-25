"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Check, Loader2, MessageCircle, Plus } from "lucide-react";
import { MoneyInput } from "@/components/money-input";
import { PayFields, type PayValue, type PocketOpt } from "@/components/shop/pay-fields";
import { ReceiptActions, ReceiptPreview } from "@/components/shop/receipt-actions";
import { sell, type SaleBrief } from "@/app/actions/pos";
import { receiptOf, type ReceiptShop } from "@/lib/receipt";
import type { PayMethod } from "@/lib/shift";
import type { CartLine } from "@/app/actions/bisnis";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const REF = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
type Mode = "now" | "later" | "wa";

/** Kasir baru (SQL 135): data yang dibutuhkan untuk checkout. */
export type PosSetup = { methods: PayMethod[]; receipt: ReceiptShop; paper: 58 | 80 };
export type Buyer = { customerId: string | null; memberId: string | null; name: string; wa: string };

/** Checkout: bayar di tempat, bayar nanti / DP, atau tagihan dikirim ke WhatsApp pembeli. */
export function Checkout({ total, items, extra, buyer, setup, owner, pockets, defaultPocket, onDone }: { total: number; items: CartLine[]; extra: number; buyer: Buyer; setup: PosSetup; owner: boolean; pockets: PocketOpt[]; defaultPocket: string | null; onDone: (s: SaleBrief) => void }) {
  const [mode, setMode] = useState<Mode>("now");
  const [name, setName] = useState(buyer.name);
  const [wa, setWa] = useState(buyer.wa);
  const [address, setAddress] = useState("");
  const [ship, setShip] = useState(0);
  const [down, setDown] = useState(0);
  const [due, setDue] = useState("");
  const [note, setNote] = useState("");
  const [pay, setPay] = useState<PayValue | null>(null);
  const [record, setRecord] = useState(true);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  // Kode tetap untuk satu checkout: menekan Simpan dua kali tidak membuat transaksi dobel.
  const ref = useRef(REF());
  const pill = (k: Mode) => `rounded-xl px-1 py-2 text-xs font-semibold ${mode === k ? "bg-white text-heading shadow-soft" : "text-muted"}`;
  const needPay = mode === "now" ? total > 0 : mode === "later" && down > 0;
  const blocked = (needPay && !pay?.ok) || (mode !== "now" && !name.trim()) || (mode === "wa" && wa.replace(/\D/g, "").length < 8) || (mode === "later" && down >= total);
  const save = () =>
    start(async () => {
      setErr("");
      const lines = mode === "wa" && ship > 0 ? [...items, { id: null, name: "Ongkos kirim", price: ship, qty: 1 }] : items;
      const r = await sell({ ref: ref.current, mode: mode === "wa" ? "wa" : "counter", items: lines, customerId: buyer.customerId, memberId: buyer.memberId, name, wa, address, note, extra, given: mode === "now" ? pay?.given : null, pays: needPay ? pay?.pays ?? [] : [], credit: mode === "later" ? { due } : null, record });
      if (r.sale) onDone(r.sale);
      else setErr(r.error ?? "Belum tersimpan. Coba lagi.");
    });
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-paper p-1">
        <button type="button" onClick={() => setMode("now")} className={pill("now")}>💵 Bayar sekarang</button>
        <button type="button" onClick={() => setMode("wa")} className={pill("wa")}>💬 Online via WA</button>
        <button type="button" onClick={() => setMode("later")} className={pill("later")}>🧾 Bayar nanti / DP</button>
      </div>
      {mode !== "now" && (
        <div className="grid grid-cols-2 gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama pelanggan" maxLength={80} className="input" aria-label="Nama pelanggan" />
          <input value={wa} onChange={(e) => setWa(e.target.value)} placeholder={mode === "wa" ? "No. WhatsApp" : "No. WA (opsional)"} inputMode="tel" className="input" aria-label="Nomor WhatsApp" />
        </div>
      )}
      {mode === "wa" && (
        <>
          <textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} maxLength={400} placeholder="Alamat kirim (opsional)" className="input" aria-label="Alamat kirim" />
          <div><p className="label">Ongkos kirim (opsional)</p><MoneyInput name="ship" onValue={setShip} /></div>
          <p className="rounded-xl bg-paper px-3 py-2 text-xs text-muted">Tagihan <b className="text-heading">{rp(total + ship)}</b> dikirim ke WhatsApp pembeli bersama cara bayarnya. Pesanan masuk ke menu Pesanan. Stok dan uang tercatat setelah Anda menandainya selesai.</p>
        </>
      )}
      {mode === "later" && (
        <div className="grid grid-cols-2 gap-2">
          <div><p className="text-xs text-muted">Uang muka (opsional)</p><MoneyInput name="down" onValue={setDown} /></div>
          <label className="text-xs text-muted">Dibayar paling lambat<input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="input" /></label>
          <p className="col-span-2 text-xs text-muted">Sisa <b className="text-heading">{rp(Math.max(0, total - down))}</b> masuk ke Tagihan &amp; Piutang usaha dan diingatkan saat jatuh tempo.</p>
        </div>
      )}
      {needPay && <PayFields key={mode} total={mode === "later" ? down : total} methods={setup.methods} pockets={pockets} defaultPocket={defaultPocket} owner={owner} onChange={setPay} showGiven={mode === "now"} />}
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan (opsional)" maxLength={400} className="input" aria-label="Catatan" />
      {owner && mode === "now" && <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={!record} onChange={(e) => setRecord(!e.target.checked)} /> Jangan catat uangnya ke Keuangan</label>}
      {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{err}</p>}
      {mode === "later" && down >= total && down > 0 && <p className="text-center text-xs font-semibold text-danger">Uang muka sudah sama dengan total. Pilih Bayar sekarang saja.</p>}
      <button type="button" disabled={busy || blocked} onClick={save} className="btn-primary w-full py-3 text-base disabled:opacity-50">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : mode === "wa" ? <MessageCircle className="h-5 w-5" /> : <Check className="h-5 w-5" />} {mode === "wa" ? "Buat tagihan" : mode === "later" ? "Simpan, bayar nanti" : `Terima ${rp(total)}`}
      </button>
    </div>
  );
}

/** Layar setelah checkout: nota WhatsApp, cetak, lalu transaksi berikutnya. */
export function SaleDone({ sale, setup, onNew }: { sale: SaleBrief; setup: PosSetup; onNew: () => void }) {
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
          {online ? <p>Kirim tagihannya, lalu tandai selesai di <Link href={`/bisnis/pesanan/${sale.order_id}`} className="font-semibold text-brand">Pesanan</Link> setelah uangnya masuk.</p> : (
            <>
              {sale.pays.map((p, i) => <p key={i}>✓ {p.name} <b className="text-heading">{rp(p.amount)}</b>{p.recorded ? " masuk ke Keuangan" : ""}</p>)}
              {!!sale.unrecorded && <p className="font-semibold text-danger">{rp(sale.unrecorded)} belum masuk Keuangan karena cara bayarnya belum punya kantong. Atur di Pengaturan Kasir.</p>}
              {sale.left > 0 && <p>🧾 Belum dibayar <b className="text-heading">{rp(sale.left)}</b>, tercatat di Tagihan &amp; Piutang.</p>}
              <p>✓ Stok berkurang{sale.cashier ? ` · kasir ${sale.cashier}` : ""}{sale.shift ? ` · shift ${sale.shift}` : ""}</p>
            </>
          )}
        </div>
        <div className="space-y-3 border-t border-line p-4">
          <ReceiptActions data={data} wa={sale.wa} paper={setup.paper} autoPrint={!online} />
          <details className="text-left text-xs"><summary className="cursor-pointer font-semibold text-brand">Lihat nota</summary><div className="mt-2"><ReceiptPreview data={data} /></div></details>
          <button type="button" onClick={onNew} className="btn-primary w-full py-3"><Plus className="h-4 w-4" /> Transaksi baru</button>
        </div>
      </div>
    </div>
  );
}
