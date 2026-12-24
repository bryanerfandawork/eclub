"use client";

import { useActionState } from "@/lib/action-state";
import { adminSetReferrer } from "@/app/actions/affiliate";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

/** Form admin: pasang / pindah / lepas pengajak (pohon affiliate). */
export function SetReferrerForm() {
  const [state, action] = useActionState<FormState, FormData>(adminSetReferrer, {});
  return (
    <form action={action} className="mt-3 space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label className="label">Member</label>
          <input name="member" required className="input" placeholder="Email, kode affiliate, atau username" />
        </div>
        <div>
          <label className="label">Pengajak baru</label>
          <input name="referrer" className="input" placeholder="Kode / email / username. Kosongkan = lepas" />
        </div>
      </div>
      <input name="note" className="input" placeholder="Catatan (opsional), misalnya: lupa pakai link saat daftar" maxLength={300} />
      <FormMessage state={state} />
      <SubmitButton>Simpan pengajak</SubmitButton>
    </form>
  );
}
