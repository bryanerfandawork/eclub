"use client";

import { useState } from "react";
import { recordTaskMoney } from "@/app/actions/ws-money";
import type { FormState } from "@/app/actions/auth";
import { MoneyRows, type MoneyChoices } from "@/components/team/money-rows";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { useActionState } from "@/lib/action-state";
import { safe } from "@/lib/safe-action";

/** Laporan uang terpisah (tanpa tugas). Setelah terkirim, isiannya kosong lagi. */
export function MoneyReportForm({ ws, choices, today, minDay }: { ws: string; choices: MoneyChoices; today: string; minDay: string }) {
  const [round, setRound] = useState(0);
  const [date, setDate] = useState(today);
  const [state, action] = useActionState<FormState, FormData>(
    safe(async (s: FormState, f: FormData) => {
      const r = await recordTaskMoney(s, f);
      if (r?.message) {
        setRound((n) => n + 1);
        setDate(today);
      }
      return r;
    }),
    undefined,
  );
  return (
    <form action={action} className="mt-5 space-y-3 rounded-2xl bg-paper p-3 ring-1 ring-line sm:p-4">
      <input type="hidden" name="ws" value={ws} />
      <label className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-heading">Tanggal</span>
        <input type="date" name="date" required value={date} onChange={(e) => setDate(e.target.value)} min={minDay} max={today} className="input w-auto text-sm" />
      </label>
      <MoneyRows key={`r${round}`} {...choices} />
      <SubmitButton className="btn-primary w-full" pendingText="Mengirim…">
        Kirim laporan
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
