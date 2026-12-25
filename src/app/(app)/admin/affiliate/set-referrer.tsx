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
          <input name="referrer" className="input" placeholder="Kode / email / username. Kosongkan = kembali ke Admin EClub" />
        </div>
      </div>
      <input name="note" className="input" placeholder="Catatan (opsional), misalnya: lupa pakai link saat daftar" maxLength={300} />
      <FormMessage state={state} />
      <SubmitButton>Simpan pengajak</SubmitButton>
    </form>
  );
}

/** Ganti pengajak langsung dari baris daftar member (member dikenali dari id). */
export function RowReferrerForm({ memberId, current }: { memberId: string; current: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(adminSetReferrer, {});
  return (
    <form action={action} className="mt-2 space-y-1.5">
      <input type="hidden" name="member" value={memberId} />
      <div className="flex gap-1.5">
        <input name="referrer" defaultValue={current ?? ""} className="input min-w-0 flex-1 py-1.5 text-xs" placeholder="Kode / email / username pengajak. Kosong = Admin" />
        <SubmitButton className="btn-primary py-1.5 text-xs" pendingText="…">Simpan</SubmitButton>
      </div>
      <input name="note" className="input py-1.5 text-xs" placeholder="Catatan (opsional)" maxLength={300} />
      <FormMessage state={state} />
    </form>
  );
}
