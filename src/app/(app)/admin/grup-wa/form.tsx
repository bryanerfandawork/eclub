"use client";

import { useActionState } from "@/lib/action-state";
import { adminSaveWaGroups } from "@/app/actions/wa-group";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { WA_GROUP } from "@/lib/wa-group";
import type { FormState } from "@/app/actions/auth";

export function WaGroupsForm({ member, affiliate, grace }: { member: string; affiliate: string; grace: number }) {
  const [state, action] = useActionState<FormState, FormData>(adminSaveWaGroups, {});
  return (
    <form action={action} className="mt-3 space-y-3">
      <div>
        <label className="label" htmlFor="wa-member">Link grup {WA_GROUP.member.name} (member Plus dan Pro AI)</label>
        <input id="wa-member" name="member" defaultValue={member} className="input" placeholder="https://chat.whatsapp.com/…" />
      </div>
      <div>
        <label className="label" htmlFor="wa-affiliate">Link grup {WA_GROUP.affiliate.name} (affiliate)</label>
        <input id="wa-affiliate" name="affiliate" defaultValue={affiliate} className="input" placeholder="https://chat.whatsapp.com/…" />
        <p className="mt-1 text-xs text-muted">Kosongkan untuk menyembunyikan ajakannya di seluruh aplikasi.</p>
      </div>
      <div>
        <label className="label" htmlFor="wa-grace">Masa tenggang setelah langganan habis (hari)</label>
        <input id="wa-grace" name="grace" defaultValue={grace} inputMode="numeric" className="input max-w-32" />
        <p className="mt-1 text-xs text-muted">Selama masa ini mereka tetap di grup dan diajak aktif lagi lewat WhatsApp. Isi 0 kalau tidak ingin mengeluarkan siapa pun.</p>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Simpan</SubmitButton>
    </form>
  );
}
