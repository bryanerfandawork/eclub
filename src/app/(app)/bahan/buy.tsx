"use client";

import { buyDigital } from "@/app/actions/digital";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { useActionState } from "@/lib/action-state";

export function BuyDigital({ id, label }: { id: string; label: string }) {
  const [state, action] = useActionState(buyDigital, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="item" value={id} />
      <SubmitButton className="btn-primary w-full py-3" pendingText="Membuat pesanan…">{label}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
