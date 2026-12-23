"use client";

import Link from "next/link";
import { useState } from "react";
import { decideMoney } from "@/app/actions/ws-money";
import type { FormState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { useActionState } from "@/lib/action-state";
import { rupiah, waktuWib } from "@/lib/format";
import { safe } from "@/lib/safe-action";
import type { PendingMoney } from "@/lib/ws-money";
import { toast } from "@/components/toast";

/** Barisnya hilang setelah diputuskan, jadi kabar berhasil ditampilkan sebagai toast. */
async function decide(s: FormState, f: FormData): Promise<FormState> {
  const r = await decideMoney(s, f);
  if (r?.message) toast(r.message);
  return r;
}

/**
 * Laporan uang masuk dari tim lewat QRIS yang tertaut ke rekening pribadi saya (SQL 121).
 * Belum masuk saldo sampai di-ACC. ACC = masuk kantong pribadi + omzet usaha + "uang usaha di kantong pribadi".
 */
export function MoneyApprovals({ items }: { items: PendingMoney[] }) {
  const [state, action] = useActionState<FormState, FormData>(safe(decide), undefined);
  if (!items.length) return null;
  return (
    <section id="lapor-uang" className="mb-3 scroll-mt-24 rounded-2xl border border-gold bg-gold-soft/50 p-4">
      <h2 className="font-bold text-heading">
        📲 Uang masuk perlu ACC Anda ({items.length})
      </h2>
      <p className="mt-0.5 text-xs text-muted">Tim melaporkan uang yang masuk ke rekening Anda. Cek mutasi rekening dulu. Sebelum di-ACC, uangnya belum dihitung di mana pun.</p>
      <ul className="mt-3 space-y-2">
        {items.map((p) => (
          <Row key={p.id} p={p} />
        ))}
      </ul>
      {items.length > 1 && (
        <form action={action} className="mt-3" data-confirm={`ACC semua ${items.length} laporan, total ${rupiah(items.reduce((n, p) => n + p.amount, 0))}?`} data-confirm-ok="Ya, ACC semua">
          {items.map((p) => (
            <input key={p.id} type="hidden" name="id" value={p.id} />
          ))}
          <input type="hidden" name="ok" value="1" />
          <SubmitButton className="btn-ghost w-full bg-white py-2 text-sm">ACC semua ({rupiah(items.reduce((n, p) => n + p.amount, 0))})</SubmitButton>
        </form>
      )}
      <FormMessage state={state} />
    </section>
  );
}

function Row({ p }: { p: PendingMoney }) {
  const [state, action] = useActionState<FormState, FormData>(safe(decide), undefined);
  const [no, setNo] = useState(false);
  const proof = p.proof && /^https?:\/\//i.test(p.proof) ? p.proof : null;
  return (
    <li className="rounded-xl bg-white p-3">
      <p className="text-lg font-bold text-success">+{rupiah(p.amount)}</p>
      <p className="text-sm text-ink">{p.note ?? "Uang masuk"}</p>
      <p className="mt-0.5 text-xs text-muted">
        {p.route} · dilaporkan {p.who} · {waktuWib(p.at)}
      </p>
      <p className="text-xs text-muted">
        {p.member && p.task ? (
          <Link href={`/tim/${p.ws}/tugas/${p.task}`} className="font-semibold text-brand">
            {p.title ?? "Tugas"} ›
          </Link>
        ) : (
          (p.title ?? "Tugas")
        )}{" "}
        · {p.ws_name}
        {proof && (
          <>
            {" · "}
            <a href={proof} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-brand">
              📎 Bukti
            </a>
          </>
        )}
      </p>
      <p className="mt-2 rounded-lg bg-paper px-3 py-2 text-xs text-heading">
        Kalau di-ACC: masuk ke <b>{p.personal ?? "kantong pribadi"}</b> dan tercatat sebagai pemasukan <b>{p.book ?? "usaha"}</b>.
      </p>
      {no ? (
        <form action={action} className="mt-2 space-y-2">
          <input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="ok" value="0" />
          <input name="reason" required autoFocus maxLength={200} className="input text-sm" placeholder="Kenapa ditolak? mis. Belum masuk ke rekening" aria-label="Alasan ditolak" />
          <div className="flex gap-2">
            <SubmitButton className="btn-primary flex-1 py-2 text-sm" pendingText="Mengirim…">
              Kirim & tolak
            </SubmitButton>
            <button type="button" onClick={() => setNo(false)} className="btn-ghost py-2 text-sm">
              Batal
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-2 flex gap-2">
          <form action={action} className="flex-1">
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="ok" value="1" />
            <SubmitButton className="btn-primary w-full py-2 text-sm" pendingText="Menyimpan…">
              ACC, sudah masuk
            </SubmitButton>
          </form>
          <button type="button" onClick={() => setNo(true)} className="btn-ghost px-5 py-2 text-sm">
            Tolak
          </button>
        </div>
      )}
      <FormMessage state={state} />
    </li>
  );
}

/** Di keuangan usaha: uang yang sudah dilaporkan tim tapi belum di-ACC pemegang rekening. Hanya info. */
export function WaitingMoney({ items }: { items: PendingMoney[] }) {
  if (!items.length) return null;
  const by = new Map<string, number>();
  for (const p of items) {
    const k = `${p.route ?? "QRIS"} · ${p.mine ? "Anda" : p.holder}`;
    by.set(k, (by.get(k) ?? 0) + p.amount);
  }
  return (
    <section className="mt-3 rounded-2xl border border-line bg-white p-4">
      <p className="text-sm font-bold text-heading">⏳ Uang masuk menunggu ACC: {rupiah(items.reduce((n, p) => n + p.amount, 0))}</p>
      <p className="text-xs text-muted">Sudah dilaporkan tim, belum dicek pemegang rekening. Belum masuk omzet dan saldo.</p>
      <ul className="mt-2 space-y-1 text-sm">
        {[...by].map(([k, v]) => (
          <li key={k} className="flex items-center justify-between gap-3">
            <span className="text-ink">{k}</span>
            <b className="text-heading">{rupiah(v)}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}
