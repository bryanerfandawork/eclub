"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { CheckCircle2 } from "lucide-react";
import { completeOrder } from "@/app/actions/shop";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";

export function CompleteForm({ id, total, pockets, defPocket, today }: { id: string; total: number; pockets: { id: string; label: string }[]; defPocket: string | null; today: string }) {
  const [state, action] = useActionState(completeOrder, undefined);
  const [record, setRecord] = useState(true);
  return (
    <form action={action} className="card space-y-3 border-success/30 p-5">
      <input type="hidden" name="id" value={id} />
      <h2 className="flex items-center gap-2 font-bold text-heading"><CheckCircle2 className="h-5 w-5 text-success" /> Selesaikan pesanan</h2>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={record} onChange={(e) => setRecord(e.target.checked)} className="h-4 w-4 accent-brand" />
        Catat Rp{total.toLocaleString("id-ID")} sebagai pemasukan di Keuangan
      </label>
      {!record && <input type="hidden" name="record" value="off" />}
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
