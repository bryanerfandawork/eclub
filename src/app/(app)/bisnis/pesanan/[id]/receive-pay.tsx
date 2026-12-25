"use client";

import { useActionState } from "@/lib/action-state";
import { payBookDebt } from "@/app/actions/book-debts";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";

/** Terima sisa pembayaran pesanan. Operator tidak memilih kantong: uang masuk ke buku usaha pemilik. */
export function ReceivePay({ debtId, orderId, left, pockets, defPocket, owner, today }: { debtId: string; orderId: string; left: number; pockets: { id: string; label: string }[]; defPocket: string | null; owner: boolean; today: string }) {
  const [state, action] = useActionState(payBookDebt, undefined);
  return (
    <form action={action} className="mt-2 space-y-2">
      <input type="hidden" name="id" value={debtId} />
      <input type="hidden" name="order" value={orderId} />
      <MoneyInput key={left} name="amount" defaultValue={left} />
      {owner && (
        <div className="grid grid-cols-2 gap-2">
          <select name="pocket_id" defaultValue={defPocket ?? pockets[0]?.id} className="input" aria-label="Uang masuk ke">
            {pockets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <input type="date" name="date" defaultValue={today} max={today} className="input" aria-label="Tanggal diterima" />
        </div>
      )}
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full">Terima pembayaran</SubmitButton>
    </form>
  );
}
