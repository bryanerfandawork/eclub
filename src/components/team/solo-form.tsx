"use client";

import { safe } from "@/lib/safe-action";
import { useActionState } from "@/lib/action-state";
import { updateSolo } from "@/app/actions/works";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

/** Ubah nama, ikon, dan mimpi Aktivitas sendiri. */
export function SoloEditForm({ id, name, icon, dreamId, dreams }: { id: string; name: string; icon: string; dreamId: string; dreams: { id: string; title: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(safe(updateSolo), {});
  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex gap-2">
        <input name="icon" defaultValue={icon} className="input w-16 text-center text-lg" maxLength={8} aria-label="Ikon" />
        <input name="name" defaultValue={name} className="input" maxLength={60} required aria-label="Nama aktivitas" />
      </div>
      <select name="dream_id" defaultValue={dreamId} className="input text-sm">
        <option value="">Mendukung mimpi… (opsional)</option>
        {dreams.map((d) => (
          <option key={d.id} value={d.id}>
            {d.title}
          </option>
        ))}
      </select>
      <SubmitButton className="btn-ghost w-full" pendingText="Menyimpan…">
        Simpan perubahan
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
