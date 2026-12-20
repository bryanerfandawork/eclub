"use client";

import { useActionState } from "@/lib/action-state";
import { SubmitButton } from "@/components/submit-button";
import { payRun } from "@/app/actions/gaji";

export function PayForm({ id, total, pockets, today }: { id: string; total: number; pockets: { id: string; label: string }[]; today: string }) {
  const [state, action] = useActionState(payRun, undefined);
  return (
    <form action={action} data-confirm={`Bayar gaji total Rp${total.toLocaleString("id-ID")}? Slip langsung terkirim ke karyawan dan tidak bisa diubah lagi.`} data-confirm-ok="Ya, bayar" className="grid gap-2 sm:grid-cols-3 sm:items-end">
      <input type="hidden" name="id" value={id} />
      <label className="text-xs text-muted">Uang keluar dari
        <select name="pocket_id" className="input mt-1" defaultValue={pockets[0]?.id ?? ""}>
          {pockets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          <option value="">Jangan catat ke Keuangan</option>
        </select>
      </label>
      <label className="text-xs text-muted">Tanggal bayar<input type="date" name="tx_date" defaultValue={today} className="input mt-1" /></label>
      <SubmitButton className="btn-gold">Bayar & kirim slip</SubmitButton>
      {state?.error && <p className="text-sm text-danger sm:col-span-3">{state.error}</p>}
      {state?.message && <p className="text-sm text-success sm:col-span-3">{state.message}</p>}
    </form>
  );
}
