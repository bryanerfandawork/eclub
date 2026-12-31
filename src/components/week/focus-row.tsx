"use client";

import Link from "next/link";
import { addDaily } from "@/app/actions/growth";
import type { FormState } from "@/app/actions/auth";
import { useActionState } from "@/lib/action-state";

/** Fokus minggu ini di Hari ini, bisa dijadikan rencana dengan satu ketukan. planned = sudah ada di rencana hari ini. */
export function FocusRow({ focus, planned, next }: { focus: string; planned: boolean; /** Berlaku mulai Senin depan. */ next: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(addDaily, {});
  const ok = planned || !!state?.message;
  return (
    <div className="py-3">
      <p className="text-xs text-muted">Fokus minggu {next ? "depan" : "ini"}</p>
      <Link href="/evaluasi#mingguan" className="block font-bold break-words text-heading">{focus}</Link>
      <form action={action} className="mt-1.5 text-xs font-semibold">
        <input type="hidden" name="title" value={focus} />
        {ok ? <span className="text-success">✓ Sudah masuk rencana hari ini</span> : <button className="text-brand">+ Jadikan rencana hari ini</button>}
      </form>
      {state?.error && <p className="mt-1 text-xs text-danger">{state.error}</p>}
    </div>
  );
}
