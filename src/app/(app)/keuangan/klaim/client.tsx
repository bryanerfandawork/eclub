"use client";

import { useActionState } from "@/lib/action-state";
import { modalToLoan } from "@/app/actions/networth";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

/** Top up lama yang tercatat modal atau pindah dana: centang, lalu jadikan talangan. */
export function ModalList({ list }: { list: { id: string; title: string; sub: string; amount: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(modalToLoan, {});
  return (
    <form action={action} className="mt-3">
      <ul className="max-h-80 divide-y divide-line overflow-y-auto">
        {list.map((t) => (
          <li key={t.id}>
            <label className="flex cursor-pointer items-center gap-3 py-2.5 text-sm">
              <input type="checkbox" name="tx" value={t.id} className="h-5 w-5 shrink-0 accent-brand" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words text-heading">{t.title}</span>
                <span className="block text-xs text-muted">{t.sub}</span>
              </span>
              <b className="whitespace-nowrap text-heading">{t.amount}</b>
            </label>
          </li>
        ))}
      </ul>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary mt-3 w-full">Jadikan talangan</SubmitButton>
    </form>
  );
}
