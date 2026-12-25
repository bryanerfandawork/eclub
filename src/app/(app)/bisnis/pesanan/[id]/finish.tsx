"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { MoneyInput } from "@/components/money-input";
import { PayFields, type PayValue, type PocketOpt } from "@/components/shop/pay-fields";
import { toast } from "@/components/toast";
import { finishOrder, settleOrder } from "@/app/actions/pos";
import type { PayMethod } from "@/lib/shift";

type P = { id: string; methods: PayMethod[]; pockets: PocketOpt[]; defaultPocket: string | null; owner: boolean; today: string };

/** Selesaikan pesanan online lewat cara bayar Kasir (SQL 135). */
export function FinishOrder({ id, total, methods, pockets, defaultPocket, owner, today }: P & { total: number }) {
  const [how, setHow] = useState<"now" | "later" | "off">("now");
  const [pay, setPay] = useState<PayValue | null>(null);
  const [down, setDown] = useState(0);
  const [due, setDue] = useState("");
  const [date, setDate] = useState(today);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const need = total > 0 && (how !== "later" || down > 0);
  const pill = (k: typeof how) => `rounded-xl px-2 py-2 text-xs font-semibold ${how === k ? "bg-white text-heading shadow-soft" : "text-muted"}`;
  return (
    <section className="card space-y-3 border-success/30 p-5">
      <h2 className="flex items-center gap-2 font-bold text-heading"><CheckCircle2 className="h-5 w-5 text-success" /> Selesaikan pesanan</h2>
      <p className="text-sm text-muted">Total <b className="text-heading">Rp{total.toLocaleString("id-ID")}</b>. Stok berkurang dan uangnya tercatat otomatis.</p>
      <div className={`grid gap-1 rounded-2xl bg-paper p-1 ${owner ? "grid-cols-3" : "grid-cols-2"}`}>
        <button type="button" onClick={() => setHow("now")} className={pill("now")}>💵 Lunas</button>
        <button type="button" onClick={() => setHow("later")} className={pill("later")}>🧾 Bayar nanti / DP</button>
        {owner && <button type="button" onClick={() => setHow("off")} className={pill("off")}>Jangan catat</button>}
      </div>
      {how === "later" && (
        <div className="grid grid-cols-2 gap-2">
          <div><p className="text-xs text-muted">Uang muka (opsional)</p><MoneyInput name="down" onValue={setDown} /></div>
          <label className="text-xs text-muted">Dibayar paling lambat<input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="input" /></label>
        </div>
      )}
      {need && <PayFields key={how} total={how === "later" ? down : total} methods={methods} pockets={pockets} defaultPocket={defaultPocket} owner={owner && how !== "off"} onChange={setPay} showGiven={false} />}
      {need && how !== "off" && <label className="block text-xs text-muted">Tanggal uang diterima<input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="input" /></label>}
      {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{err}</p>}
      <button type="button" disabled={busy || (need && !pay?.ok) || (how === "later" && down >= total)} onClick={() => start(async () => { setErr(""); const r = await finishOrder(id, { pays: need ? pay?.pays ?? [] : [], credit: how === "later" ? { due } : null, record: how !== "off", date }); if (!r.sale) return setErr(r.error ?? "Belum tersimpan. Coba lagi."); toast(r.sale.unrecorded ? "Selesai. Uangnya belum masuk Keuangan, hubungkan kantongnya di Pengaturan Kasir." : "Pesanan selesai ✓"); router.refresh(); })} className="btn w-full bg-success text-white hover:brightness-110 disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Tandai selesai</button>
    </section>
  );
}

/** Pelanggan melunasi (sebagian atau semua). Tunainya ikut dihitung di laci shift. */
export function SettleOrder({ id, left, methods, pockets, defaultPocket, owner, today }: P & { left: number }) {
  const [amount, setAmount] = useState(left);
  const [pay, setPay] = useState<PayValue | null>(null);
  const [date, setDate] = useState(today);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  return (
    <div className="mt-2 space-y-2">
      <MoneyInput key={left} name="amount" defaultValue={left} onValue={setAmount} />
      {amount > 0 && <PayFields total={amount} methods={methods} pockets={pockets} defaultPocket={defaultPocket} owner={owner} onChange={setPay} showGiven={false} />}
      {owner && <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="input" aria-label="Tanggal diterima" />}
      {err && <p className="text-sm font-semibold text-danger">{err}</p>}
      <button type="button" disabled={busy || !pay?.ok || amount <= 0} onClick={() => start(async () => { setErr(""); const r = await settleOrder(id, pay?.pays ?? [], date); if (r.error) return setErr(r.error); toast(r.left ? `Tercatat ✓ Sisa Rp${r.left.toLocaleString("id-ID")}` : "Lunas! 🎉"); router.refresh(); })} className="btn-primary w-full disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Terima pembayaran</button>
    </div>
  );
}
