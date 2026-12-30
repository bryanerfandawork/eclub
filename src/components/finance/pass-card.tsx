"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { keepPass } from "@/app/actions/finance";
import { CatatButton } from "./quick-add";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

/** Sisa uang lewat: diteruskan, atau ternyata bagian saya. book "" = Pribadi. */
export function PassCard({ left, book, wallet, canTransfer, cats }: { left: number; book: string; wallet: "personal" | "business"; canTransfer: boolean; cats: { key: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(keepPass, {});
  return (
    <div className="mt-3 rounded-2xl bg-gold-soft/50 p-3.5">
      <p className="flex justify-between gap-3 text-sm"><b className="text-heading">Uang lewat yang masih di Anda</b><b className="whitespace-nowrap text-heading">Rp{left.toLocaleString("id-ID")}</b></p>
      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
        <CatatButton preset={{ kind: "out", category: "lewat", book, wallet, amount: left }} className="btn-primary py-2.5 text-sm">Teruskan ke orang lain</CatatButton>
        {canTransfer && <CatatButton preset={{ kind: "transfer", category: "lewat", amount: left }} className="btn-ghost py-2.5 text-sm">Teruskan ke kas usaha</CatatButton>}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="btn-ghost py-2.5 text-sm">Ini bagian saya</button>
      </div>
      {open && (
        <form action={action} className="mt-3 space-y-2.5">
          <input type="hidden" name="book_id" value={book} />
          <label className="block text-xs font-medium text-muted">Berapa yang menjadi milik Anda?<span className="mt-1 block"><MoneyInput name="amount" defaultValue={left} required /></span></label>
          <label className="block text-xs font-medium text-muted">Dicatat sebagai
            <select name="category" className="input mt-1">{cats.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
          </label>
          <p className="text-xs text-muted">Saldo kantong tetap. Uangnya menjadi pemasukan pada tanggal diterimanya.</p>
          <SubmitButton className="btn-primary w-full py-2.5 text-sm">Simpan</SubmitButton>
        </form>
      )}
      <FormMessage state={state} />
    </div>
  );
}
