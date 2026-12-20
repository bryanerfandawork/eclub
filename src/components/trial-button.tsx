"use client";

import { useActionState } from "@/lib/action-state";
import { startTrial } from "@/app/actions/trial";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";

export function TrialButton({ days, className = "btn-primary w-full" }: { days: number; className?: string }) {
  const [state, action] = useActionState(startTrial, undefined);
  return (
    <form action={action} className="space-y-2">
      <SubmitButton className={className} pendingText="Membuka Plus…">
        Mulai Trial Plus {days} hari, gratis
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
