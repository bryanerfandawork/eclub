"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { CheckCircle2 } from "lucide-react";
import { completeOrder } from "@/app/actions/shop";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";

export function CompleteForm({ id, total, pockets, defPocket, today }: { id: string; total: number; pockets: { id: string; label: string }[]; defPocket: string | null; today: string }) {
  const [state, action] = useActionState(completeOrder, undefined);
  const [how, setHow] = useState<"now" | "later" | "off">("now");
  const record = how === "now";
  const pill = (k: typeof how) => `rounded-xl px-2 py-2 text-xs font-semibold ${how === k ? "bg-white text-heading shadow-soft" : "text-muted"}`;
  return (
    <form action={action} className="card space-y-3 border-success/30 p-5">
      <input type="hidden" name="id" value={id} />
      <h2 className="flex items-center gap-2 font-bold text-heading"><CheckCircle2 className="h-5 w-5 text-success" /> Selesaikan pesanan</h2>
      <p className="text-sm text-muted">Total <b className="text-heading">Rp{total.toLocaleString("id-ID")}</b>. Bagaimana pembayarannya?</p>
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-paper p-1">
        <button type="button" onClick={() => setHow("now")} className={pill("now")}>💵 Lunas</button>
        <button type="button" onClick={() => setHow("later")} className={pill("later")}>🧾 Bayar nanti / DP</button>
        <button type="button" onClick={() => setHow("off")} className={pill("off")}>Jangan catat</button>
      </div>
      {how === "off" && <input type="hidden" name="record" value="off" />}
      {how === "later" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="credit" value="1" />
          <div>
            <p className="label text-xs">Uang muka yang sudah diterima (opsional)</p>
            <MoneyInput name="down" />
          </div>
          <div>
            <label className="label text-xs" htmlFor="due">Dibayar paling lambat</label>
            <input id="due" type="date" name="due" className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label text-xs" htmlFor="pocket_down">Uang muka masuk ke</label>
            <select id="pocket_down" name="pocket_id" defaultValue={defPocket ?? pockets[0]?.id} className="input">
              {pockets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <p className="text-xs text-muted sm:col-span-2">Sisanya masuk ke Tagihan &amp; Piutang usaha dan diingatkan saat jatuh tempo.</p>
        </div>
      )}
      {record && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label text-xs" htmlFor="pocket_id">Uang masuk ke kantong</label>
            <select id="pocket_id" name="pocket_id" defaultValue={defPocket ?? pockets[0]?.id} className="input">
              {pockets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label text-xs" htmlFor="tx_date">Tanggal uang diterima</label>
            <input id="tx_date" type="date" name="tx_date" defaultValue={today} max={today} className="input" />
          </div>
        </div>
      )}
      <FormMessage state={state} />
      <SubmitButton className="btn w-full bg-success text-white hover:brightness-110">Tandai selesai</SubmitButton>
    </form>
  );
}
