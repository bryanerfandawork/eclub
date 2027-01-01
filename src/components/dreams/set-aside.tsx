"use client";

import { useState } from "react";
import { setAside } from "@/app/actions/dream-daily";
import type { FormState } from "@/app/actions/auth";
import { MoneyInput } from "@/components/money-input";
import { cheerToast } from "@/components/toast";
import { SubmitButton } from "@/components/submit-button";
import { useActionState } from "@/lib/action-state";

export const rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;
export const chip = (on: boolean) => `min-h-9 rounded-full border px-3 text-xs font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-card text-heading"}`;

/** Pilih nominal lalu sisihkan. Dipakai di Hari ini dan setelah mencatat uang masuk. */
export function SetAsideForm({ dream, options, first, pocket, onDone, onLater, remember = false }: { dream: string; options: { amount: number; hint?: string }[]; first: number; pocket: { id: string; name: string }; onDone?: () => void; onLater: () => void; /** Ingat nominalnya untuk besok. */ remember?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(async (p: FormState, f: FormData) => {
    const r = await setAside(p, f);
    if (r?.message) {
      onDone?.();
      cheerToast("mimpi");
    }
    return r;
  }, undefined);
  const [amount, setAmount] = useState(first);
  const [own, setOwn] = useState(false);
  return (
    <form action={action} className="space-y-2.5 text-sm">
      <input type="hidden" name="dream_id" value={dream} />
      <input type="hidden" name="pocket_id" value={pocket.id} />
      {remember && <input type="hidden" name="remember" value="1" />}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih nominal">
        {options.map((o) => (
          <button key={o.amount} type="button" data-no-busy aria-pressed={!own && amount === o.amount} onClick={() => { setOwn(false); setAmount(o.amount); }} className={chip(!own && amount === o.amount)}>
            {rp(o.amount)}{o.hint && <span className="font-normal opacity-80"> · {o.hint}</span>}
          </button>
        ))}
        <button type="button" data-no-busy aria-pressed={own} onClick={() => setOwn(true)} className={chip(own)}>Tulis sendiri</button>
      </div>
      {own ? <MoneyInput name="amount" placeholder="Misal: 15.000" required /> : <input type="hidden" name="amount" value={amount} />}
      <p className="text-xs text-muted">Uangnya tetap di {pocket.name}, hanya ditandai untuk mimpi ini.</p>
      {state?.error && <p className="text-xs text-danger" role="alert">{state.error}</p>}
      <div className="flex gap-2">
        <button type="button" data-no-busy onClick={onLater} className="btn-ghost flex-1 py-2 text-sm">Nanti saja</button>
        <SubmitButton className="btn-primary flex-1 py-2 text-sm">Sisihkan</SubmitButton>
      </div>
    </form>
  );
}
