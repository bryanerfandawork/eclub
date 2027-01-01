"use client";

import { useEffect } from "react";
import { advanceStage } from "@/app/actions/sef";
import { SubmitButton } from "@/components/submit-button";
import { toast } from "@/components/toast";
import type { FormState } from "@/app/actions/auth";
import { useActionState } from "@/lib/action-state";

export function AdvanceButton({ name, after }: { name: string; after: string }) {
  const [state, action] = useActionState<FormState, FormData>(advanceStage, undefined);
  useEffect(() => {
    if (state?.message) toast(state.message, "cheer");
  }, [state]);
  return (
    <form action={action} className="mt-3 rounded-2xl bg-gold-soft p-4 text-center">
      <p className="text-sm text-heading">🎉 {after}</p>
      <SubmitButton className="btn-primary mt-3 w-full py-3" pendingText="Menyimpan…">Naik ke {name}</SubmitButton>
      {state?.error && <p className="mt-2 text-xs text-danger" role="alert">{state.error}</p>}
    </form>
  );
}
