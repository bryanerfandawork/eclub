"use client";

import { useState } from "react";
import { registerEvent } from "@/app/actions/schedule";
import type { FormState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { useActionState } from "@/lib/action-state";
import { TIER_NAME, type EventTier } from "@/lib/event-offer";

const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");

export function TierForm({ id, initial, solo, guided, plus, full, bonus }: { id: string; initial: EventTier; solo: number; guided: number | null; plus: boolean; full: number; bonus: { solo: string; guided: string; mentoring: boolean } }) {
  const [tier, setTier] = useState<EventTier>(initial);
  const [state, action] = useActionState<FormState, FormData>(registerEvent, {});
  const options = [
    { key: "solo" as const, price: solo, d: "Pelatihan, rekaman, tujuh bahan bonus, dan e-sertifikat.", b: bonus.solo },
    ...(guided ? [{ key: "guided" as const, price: guided, d: bonus.mentoring ? "Semua isi paket Mandiri, ditambah 1 sesi mentoring 1-on-1 dengan Bryan." : "Semua isi paket Mandiri, ditambah sesi kelompok di hari ke-30.", b: bonus.guided }] : []),
  ];
  const price = tier === "guided" && guided ? guided : solo;
  return (
    <form action={action} className="mt-6 space-y-3">
      <input type="hidden" name="event" value={id} />
      {options.map((x) => (
        <label key={x.key} className={`flex cursor-pointer gap-3 rounded-2xl border bg-white p-5 transition ${tier === x.key ? "border-brand ring-2 ring-brand/20" : "border-line"}`}>
          <input type="radio" name="tier" value={x.key} checked={tier === x.key} onChange={() => setTier(x.key)} className="mt-1 h-4 w-4 shrink-0 accent-brand" />
          <span className="flex-1">
            <span className="flex items-baseline justify-between gap-3">
              <b className="text-heading">{TIER_NAME[x.key]}</b>
              <b className="text-right text-lg text-heading">{x.key === "solo" && plus && x.price < full && <span className="mr-2 text-sm font-normal text-muted line-through">{rp(full)}</span>}{x.price > 0 ? rp(x.price) : "Gratis"}</b>
            </span>
            <span className="mt-1 block text-sm leading-relaxed text-muted">{x.d}</span>
            {x.key === "solo" && plus && x.price < full && <span className="mt-1 block text-sm text-muted">Ini harga member Plus dan Pro AI.</span>}
            {x.b && <span className="mt-2 block text-sm leading-relaxed font-semibold text-brand">{x.b}</span>}
          </span>
        </label>
      ))}
      <SubmitButton className="btn-primary mt-2 w-full py-3.5 text-[15px]" pendingText="Menyiapkan pembayaran…">
        {price > 0 ? `Lanjut bayar ${rp(price)}` : "Daftar gratis"}
      </SubmitButton>
      <FormMessage state={state} />
      <p className="text-center text-xs leading-relaxed text-muted">Punya kode teman atau kupon? Masukkan di halaman pembayaran.</p>
    </form>
  );
}
