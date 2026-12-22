"use client";

import Link from "next/link";
import { useActionState } from "@/lib/action-state";
import { setNetView, settleNet, undoNet } from "@/app/actions/networth";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

const rp = (n: number) => `Rp${Math.abs(n).toLocaleString("id-ID")}`;
export type NetOffset = { id: string; date: string; amount: number };

/**
 * Hitung gabungan (Ridha, 23 Des 2026): uang pribadi di usaha dikurangi uang usaha di kantong pribadi.
 * Bawaan mati (terpisah). Selisih gratis; melunasi keduanya = Plus (fin_claim).
 */
export function NetCard({ bookId, name, adv, held, on, canSettle, offsets }: { bookId: string; name: string; adv: number; held: number; on: boolean; canSettle: boolean; offsets: NetOffset[] }) {
  const [s1, toggle] = useActionState<FormState, FormData>(setNetView, {});
  const [s2, settle] = useActionState<FormState, FormData>(settleNet, {});
  const [s3, undo] = useActionState<FormState, FormData>(undoNet, {});
  const net = adv - held;
  const both = Math.min(adv, held);
  if (!on && !(adv > 0 && held > 0) && !offsets.length) return null;
  const Switch = (
    <form action={toggle}>
      <input type="hidden" name="book_id" value={bookId} />
      <input type="hidden" name="on" value={on ? "0" : "1"} />
      <SubmitButton className="shrink-0 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-brand">{on ? "Pisahkan lagi" : "Hitung gabungan"}</SubmitButton>
    </form>
  );
  return (
    <section className="mt-3 rounded-2xl border border-line bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-heading">⚖️ {on ? "Hitungan gabungan" : "Gabungkan hitungannya?"}</p>
          {!on && <p className="mt-0.5 text-xs text-muted">Lihat selisih uang pribadi Anda di {name} dan uang {name} di kantong pribadi. Catatannya tidak berubah.</p>}
        </div>
        {Switch}
      </div>
      {on && (
        <>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">Uang pribadi Anda di {name}</dt><dd className="font-semibold whitespace-nowrap text-heading">{rp(adv)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Uang {name} di kantong pribadi</dt><dd className="font-semibold whitespace-nowrap text-heading">{held > 0 ? "−" : ""}{rp(held)}</dd></div>
          </dl>
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-paper px-4 py-3">
            <b className="min-w-0 text-sm text-heading">{net > 0 ? `${name} masih kurang ke Anda` : net < 0 ? `Sisa uang ${name} di Anda` : "Sudah pas, tidak ada selisih"}</b>
            <b className={`text-lg whitespace-nowrap ${net < 0 ? "text-danger" : "text-brand"}`}>{rp(net)}</b>
          </div>
          {both > 0 &&
            (canSettle ? (
              <form action={settle} className="mt-3" data-confirm={`Lunasi ${rp(both)} dari keduanya? Tidak ada uang yang berpindah. ${net > 0 ? `Setelah ini ${name} tinggal berutang ${rp(net)} ke Anda.` : net < 0 ? `Setelah ini Anda tinggal memegang ${rp(net)} uang ${name}.` : "Setelah ini keduanya lunas."}`} data-confirm-ok="Ya, lunasi" data-confirm-tone="info">
                <input type="hidden" name="book_id" value={bookId} />
                <input type="hidden" name="amount" value={both} />
                <SubmitButton className="btn-primary w-full py-2.5">Lunasi {rp(both)} dari keduanya</SubmitButton>
                <p className="mt-1.5 text-[11px] text-muted">Tidak ada uang yang berpindah. Bisa dibatalkan.</p>
              </form>
            ) : (
              <Link href="/paket" className="mt-3 block rounded-xl border border-dashed border-line px-4 py-2.5 text-center text-xs font-semibold text-muted hover:border-gold">🔒 Lunasi {rp(both)} dari keduanya sekali tekan · Plus</Link>
            ))}
        </>
      )}
      {offsets.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-xs">
          {offsets.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3">
              <span className="text-muted">✓ {o.date}: saling melunasi {rp(o.amount)}</span>
              <form action={undo} data-confirm={`Batalkan pelunasan ${rp(o.amount)}? Kedua catatannya kembali seperti semula.`} data-confirm-ok="Ya, batalkan" data-confirm-tone="info">
                <input type="hidden" name="offset_id" value={o.id} />
                <SubmitButton className="font-semibold text-brand">Batalkan</SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}
      {/* Berhasil langsung terlihat dari angkanya; yang perlu ditulis hanya kesalahan. */}
      {[s1, s2, s3].map((s, i) => (s?.error ? <FormMessage key={i} state={s} /> : null))}
    </section>
  );
}
