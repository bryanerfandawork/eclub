"use client";

import { useEffect, useState } from "react";
import { toast } from "@/components/toast";
import { useActionState } from "@/lib/action-state";
import { matchPocket } from "@/app/actions/finance";
import { CatatButton } from "@/components/finance/quick-add";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

const rp = (n: number) => `${n < 0 ? "−" : ""}Rp${Math.abs(n).toLocaleString("id-ID")}`;

/** Ketik saldo asli, lihat selisihnya, pilih asalnya. Selisih menjadi satu catatan yang bisa dihapus dari Riwayat (SQL 157). */
export function MatchForm({ pocket, book, hasOpening, cash, children }: { pocket: { id: string; name: string; balance: number }; /** Kunci buku untuk lembar Catat. */ book: string; hasOpening: boolean; cash: boolean; /** Catatan yang mungkin dobel. */ children?: React.ReactNode }) {
  const [real, setReal] = useState<number | null>(null);
  const [state, action, busy] = useActionState<FormState, FormData>(matchPocket, {});
  useEffect(() => {
    if (state?.message) toast(state.message);
  }, [state]);
  const diff = real === null ? 0 : real - pocket.balance;
  // Saldo awal hanya masuk akal bila uang aslinya lebih banyak dan belum pernah diisi.
  const opening = diff > 0 && !hasOpening;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="pocket_id" value={pocket.id} />
      <section className="card p-5">
        <label htmlFor="real" className="block text-base font-bold text-heading">{cash ? "Berapa uang tunai yang ada sekarang?" : `Berapa saldo ${pocket.name} sekarang?`}</label>
        <p className="mt-0.5 text-sm text-muted">{cash ? "Hitung uangnya, lalu tulis di sini." : "Buka aplikasi banknya, lalu tulis angkanya di sini."}</p>
        <div className="mt-3 text-lg font-bold" onInput={(e) => { const v = (e.target as HTMLInputElement).value.replace(/[^\d]/g, ""); setReal(v ? Number(v) : null); }}>
          <MoneyInput id="real" name="real" required zero placeholder="Saldo asli" />
        </div>
        <dl className="mt-4 divide-y divide-line text-sm">
          <div className="flex justify-between gap-3 py-2.5"><dt className="text-muted">Menurut catatan EClub</dt><dd className={`font-semibold whitespace-nowrap ${pocket.balance < 0 ? "text-danger" : "text-heading"}`}>{rp(pocket.balance)}</dd></div>
          {real !== null && <div className="flex justify-between gap-3 py-2.5"><dt className="font-bold text-heading">{diff === 0 ? "Sudah cocok" : diff > 0 ? "Belum tercatat" : "Kelebihan catatan"}</dt><dd className={`font-bold whitespace-nowrap ${diff === 0 ? "text-success" : "text-danger"}`}>{diff === 0 ? "✓" : rp(Math.abs(diff))}</dd></div>}
        </dl>
      </section>

      {real !== null && diff !== 0 && children}

      {real !== null && (
        <section className="card p-5">
          {diff === 0 ? (
            <SubmitButton className="btn-primary w-full py-3">Tandai sudah cocok</SubmitButton>
          ) : (
            <>
              <h2 className="font-bold text-heading">Selisihnya dari mana?</h2>
              <div className="mt-3 space-y-3">
                {opening && (
                  <div>
                    <button name="how" value="opening" disabled={busy} className="btn-primary w-full py-3">Uang yang sudah ada sebelum mencatat</button>
                    <p className="mt-1 text-xs text-muted">Diisi sebagai saldo awal, sebelum catatan pertama Anda. Tidak dihitung sebagai penghasilan.</p>
                  </div>
                )}
                <div>
                  <CatatButton preset={{ kind: diff > 0 ? "in" : "out", book, pocket_id: pocket.id, amount: Math.abs(diff) }} className="btn-ghost w-full py-3">Ada yang lupa dicatat</CatatButton>
                  <p className="mt-1 text-xs text-muted">Catat dulu transaksinya, lalu cocokkan lagi.</p>
                </div>
                <div>
                  <button name="how" value="adjust" disabled={busy} className="btn-ghost w-full py-3">Tidak tahu, samakan saja</button>
                  <p className="mt-1 text-xs text-muted">Dibuat satu catatan &quot;Penyesuaian saldo&quot; {rp(Math.abs(diff))}. Tidak dihitung sebagai penghasilan atau belanja.</p>
                </div>
              </div>
              <p className="mt-4 text-xs text-muted">Salah pilih? Hapus catatannya di Riwayat, saldonya kembali seperti semula.</p>
            </>
          )}
        </section>
      )}
      {state?.error && <FormMessage state={state} />}
    </form>
  );
}
