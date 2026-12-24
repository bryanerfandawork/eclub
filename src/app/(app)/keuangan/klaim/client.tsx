"use client";

import { useActionState } from "@/lib/action-state";
import { useState } from "react";
import { markTransfer, returnCapital } from "@/app/actions/networth";
import { SubmitButton } from "@/components/submit-button";
import { MoneyInput } from "@/components/money-input";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

type Item = { id: string; title: string; sub: string; amount: string };
type PocketOpt = { id: string; name: string };

/** Catatan lama: centang, lalu jadikan pinjaman atau modal. Saldo tidak berubah. */
export function TransferList({ list, capital }: { list: Item[]; /** Boleh dijadikan modal (pindah dana biasa ke kas usaha). */ capital: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(markTransfer, {});
  const [to, setTo] = useState<"loan" | "capital">("loan");
  return (
    <form action={action} className="mt-3">
      <input type="hidden" name="to" value={to} />
      <ul className="max-h-80 divide-y divide-line overflow-y-auto">
        {list.map((t) => (
          <li key={t.id}>
            <label className="flex cursor-pointer items-center gap-3 py-2.5 text-sm">
              <input type="checkbox" name="tx" value={t.id} className="h-5 w-5 shrink-0 accent-brand" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words text-heading">{t.title}</span>
                <span className="block text-xs text-muted">{t.sub}</span>
              </span>
              <b className="whitespace-nowrap text-heading">{t.amount}</b>
            </label>
          </li>
        ))}
      </ul>
      {capital && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {([["loan", "🤝 Pinjaman", "Harus dikembalikan"], ["capital", "🌱 Modal", "Tidak ditagih"]] as const).map(([k, l, d]) => (
            <button key={k} type="button" aria-pressed={to === k} onClick={() => setTo(k)} className={`rounded-2xl border p-3 text-left ${to === k ? "border-brand bg-brand/5" : "border-line"}`}>
              <span className="block text-sm font-semibold text-heading">{l}</span>
              <span className="block text-xs text-muted">{d}</span>
            </button>
          ))}
        </div>
      )}
      <FormMessage state={state} />
      <SubmitButton className="btn-ghost mt-3 w-full">{to === "loan" ? "Jadikan pinjaman" : "Jadikan modal"}</SubmitButton>
    </form>
  );
}

const Select = ({ list, name, label }: { list: PocketOpt[]; name: string; label: string }) => (
  <label className="block">
    <span className="text-xs font-medium text-muted">{label}</span>
    <select name={name} required className="input mt-1" defaultValue={list[0]?.id}>
      {list.map((p) => (
        <option key={p.id} value={p.id}>{p.name}</option>
      ))}
    </select>
  </label>
);

/** Kembalikan modal (boleh sebagian): kas usaha berkurang, uang pribadi bertambah, catatan modal berkurang. */
export function ReturnCapital({ bookId, left, bizPockets, personal }: { bookId: string; left: number; bizPockets: PocketOpt[]; personal: PocketOpt[] }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(returnCapital, {});
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-3 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink">
        ↩️ Kembalikan modal
      </button>
    );
  return (
    <form action={action} className="mt-3 space-y-2.5 rounded-2xl bg-paper p-3">
      <input type="hidden" name="book_id" value={bookId} />
      <MoneyInput name="amount" defaultValue={left} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Select list={bizPockets} name="from" label="Diambil dari kantong usaha" />
        <Select list={personal} name="to" label="Masuk ke kantong pribadi" />
      </div>
      <p className="text-xs text-muted">Boleh sebagian. Ini bukan biaya usaha dan bukan penghasilan Anda. Kalau yang diambil keuntungan, pakai Pindah dana › Gaji diri sendiri.</p>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full py-2.5">Simpan</SubmitButton>
    </form>
  );
}
