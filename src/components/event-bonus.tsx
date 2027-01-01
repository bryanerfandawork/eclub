"use client";

import Link from "next/link";
import { Gift } from "lucide-react";
import { claimEventBonus } from "@/app/actions/schedule";
import type { FormState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { useActionState } from "@/lib/action-state";
import { BONUS_NAME, type MyEventBonus } from "@/lib/event-offer";
import { tanggal } from "@/lib/format";

/** Bonus paket event: kemajuan syaratnya, lalu tombol untuk mengaktifkan. */
export function EventBonusCard({ b, today }: { b: MyEventBonus; today: string }) {
  const [state, action] = useActionState<FormState, FormData>(claimEventBonus, {});
  const ready = b.need === 0 || b.done >= b.need;
  const started = today >= b.from;
  if (state?.message) return <p className="rounded-2xl bg-success/10 p-4 font-semibold text-success">{state.message}</p>;
  return (
    <section className="rounded-2xl border border-gold/50 bg-gold-soft p-5">
      <p className="flex items-center gap-2 font-bold text-heading"><Gift className="h-5 w-5 shrink-0 text-brand" /> Bonus Anda: {BONUS_NAME[b.kind]}</p>
      {ready ? (
        <form action={action} className="mt-2">
          <input type="hidden" name="bonus" value={b.id} />
          <p className="text-sm leading-relaxed text-ink">Anda yang memilih kapan mulainya. Masa aktif dihitung sejak tombol ini ditekan. Kalau paket Anda masih berjalan, waktunya ditambahkan.</p>
          <SubmitButton className="btn-primary mt-3" pendingText="Mengaktifkan…">Aktifkan sekarang</SubmitButton>
          <FormMessage state={state} />
        </form>
      ) : (
        <>
          <p className="mt-2 text-sm leading-relaxed text-ink">
            Terbuka sesudah Anda mengisi EClub di {b.need} hari yang berbeda, dihitung mulai {tanggal(b.from)}. Akun Gratis sudah cukup.
            {started && <b className="text-heading"> Sudah {b.done} dari {b.need} hari.</b>}
          </p>
          {started && (
            <>
              <div className="mt-3 flex gap-1.5" aria-hidden>
                {Array.from({ length: b.need }, (_, i) => <span key={i} className={`h-2.5 flex-1 rounded-full ${i < b.done ? "bg-brand" : "bg-white"}`} />)}
              </div>
              <Link href="/today" className="mt-3 inline-block text-sm font-semibold text-brand">Isi hari ini</Link>
            </>
          )}
        </>
      )}
    </section>
  );
}
