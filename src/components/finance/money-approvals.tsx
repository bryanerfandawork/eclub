"use client";

import Link from "next/link";
import { useState } from "react";
import { decideMoney } from "@/app/actions/ws-money";
import type { FormState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { useActionState } from "@/lib/action-state";
import { rupiah, tanggalPendek, tanggalWib } from "@/lib/format";
import { safe } from "@/lib/safe-action";
import type { PendingMoney } from "@/lib/ws-money";
import { toast } from "@/components/toast";
import { CancelMoneyForm } from "@/components/team/money-records";

/** Barisnya hilang setelah diputuskan, jadi kabar berhasil ditampilkan sebagai toast. */
async function decide(s: FormState, f: FormData): Promise<FormState> {
  const r = await decideMoney(s, f);
  if (r?.message) toast(r.message);
  return r;
}

const isOut = (p: PendingMoney) => p.kind === "out";
const sum = (l: PendingMoney[], out: boolean) => l.filter((p) => isOut(p) === out).reduce((n, p) => n + p.amount, 0);
const dayOf = (p: PendingMoney) => (p.date ? tanggalPendek(p.date) : tanggalWib(p.at));

function Totals({ items }: { items: PendingMoney[] }) {
  const i = sum(items, false);
  const o = sum(items, true);
  return (
    <>
      {i > 0 && <span className="text-success">+{rupiah(i)}</span>}
      {i > 0 && o > 0 && " · "}
      {o > 0 && <span className="text-danger">−{rupiah(o)}</span>}
    </>
  );
}

/**
 * Laporan uang dari tim yang perlu keputusan saya (SQL 121/122), dikelompokkan per orang per hari.
 * Tiap item: ACC, minta revisi, atau batalkan (alasan wajib, bisa minta persetujuan pembuat laporan).
 * Belum masuk saldo sampai di-ACC. QRIS = masuk kantong pribadi + omzet usaha + "uang usaha di kantong pribadi".
 */
export function MoneyApprovals({ items, recent = [] }: { items: PendingMoney[]; recent?: PendingMoney[] }) {
  const [state, action] = useActionState<FormState, FormData>(safe(decide), undefined);
  if (!items.length && !recent.length) return null;
  const groups = new Map<string, PendingMoney[]>();
  for (const p of items) {
    const k = [p.ws, p.who, dayOf(p)].join("|");
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const ready = items.filter((p) => !p.cancel_ask);
  return (
    <section id="lapor-uang" className={`mb-3 scroll-mt-24 rounded-2xl border p-4 ${items.length ? "border-gold bg-gold-soft/50" : "border-line bg-white"}`}>
      {items.length > 0 && (
        <>
          <h2 className="font-bold text-heading">💰 Laporan uang perlu ACC Anda ({items.length})</h2>
          <p className="mt-0.5 text-xs text-muted">Cek satu per satu. Benar: ACC. Tidak sesuai: minta revisi. Sebelum di-ACC, uangnya belum dihitung di mana pun.</p>
          {[...groups].map(([k, l]) => (
            <div key={k} className="mt-3">
              <p className="text-sm font-semibold text-heading">
                {l[0].who} · {l[0].ws_name}
              </p>
              <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-muted">
                <span>{dayOf(l[0])}</span>
                <span className="font-semibold">
                  <Totals items={l} />
                </span>
              </p>
              <ul className="mt-1.5 space-y-2">
                {l.map((p) => (
                  <Row key={p.id} p={p} />
                ))}
              </ul>
            </div>
          ))}
          {ready.length > 1 && (
            <form action={action} className="mt-3" data-confirm={`ACC semua ${ready.length} item? ${[sum(ready, false) && `Masuk ${rupiah(sum(ready, false))}`, sum(ready, true) && `Keluar ${rupiah(sum(ready, true))}`].filter(Boolean).join(", ")}.`} data-confirm-ok="Ya, ACC semua">
              {ready.map((p) => (
                <input key={p.id} type="hidden" name="id" value={p.id} />
              ))}
              <input type="hidden" name="ok" value="1" />
              <SubmitButton className="btn-ghost w-full bg-white py-2 text-sm">ACC semua ({ready.length} item)</SubmitButton>
            </form>
          )}
          <FormMessage state={state} />
        </>
      )}
      {recent.length > 0 && (
        <details className={items.length ? "mt-3" : ""} open={recent.some((p) => p.cancel_reply)}>
          <summary className="cursor-pointer text-sm font-semibold text-brand">✓ Laporan uang yang sudah di-ACC ({recent.length})</summary>
          <ul className="mt-2 space-y-2">
            {recent.map((p) => (
              <DoneRow key={p.id} p={p} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function CancelTalk({ p }: { p: PendingMoney }) {
  if (p.cancel_ask)
    return (
      <p className="mt-2 rounded-lg bg-paper px-3 py-2 text-xs text-heading">
        ❓ Menunggu jawaban {p.who} soal pembatalan: {p.cancel_ask}
      </p>
    );
  if (p.cancel_reply)
    return (
      <p className="mt-2 rounded-lg bg-paper px-3 py-2 text-xs text-heading">
        ✋ {p.who} tidak setuju dibatalkan: {p.cancel_reply}
      </p>
    );
  return null;
}

function Head({ p }: { p: PendingMoney }) {
  const proof = p.proof && /^https?:\/\//i.test(p.proof) ? p.proof : null;
  return (
    <>
      <p className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-sm break-words text-ink">{p.note ?? (isOut(p) ? "Uang keluar" : "Uang masuk")}</span>
        <b className={`shrink-0 text-base ${isOut(p) ? "text-danger" : "text-success"}`}>
          {isOut(p) ? "−" : "+"}
          {rupiah(p.amount)}
        </b>
      </p>
      <p className="text-xs text-muted">
        {isOut(p) ? "Dibayar dari" : "Masuk ke"} {p.route ?? "kantong usaha"}
        {p.qris !== false && p.personal ? ` (${p.personal})` : ""}
        {p.title && (
          <>
            {" · "}
            {p.member && p.task ? (
              <Link href={`/tim/${p.ws}/tugas/${p.task}`} className="font-semibold text-brand">
                {p.title} ›
              </Link>
            ) : (
              p.title
            )}
          </>
        )}
        {proof && (
          <>
            {" · "}
            <a href={proof} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-brand">
              📎 Bukti
            </a>
          </>
        )}
      </p>
    </>
  );
}

function Row({ p }: { p: PendingMoney }) {
  const [state, action] = useActionState<FormState, FormData>(safe(decide), undefined);
  const [mode, setMode] = useState<"" | "fix" | "cancel">("");
  return (
    <li className="rounded-xl bg-white p-3">
      <Head p={p} />
      <CancelTalk p={p} />
      {mode === "fix" && (
        <form action={action} className="mt-2 space-y-2">
          <input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="ok" value="0" />
          <input name="reason" required autoFocus maxLength={200} className="input text-sm" placeholder="Apa yang perlu diperbaiki? mis. Di nota 45rb" aria-label="Yang perlu diperbaiki" />
          <div className="flex gap-2">
            <SubmitButton className="btn-primary flex-1 py-2 text-sm" pendingText="Mengirim…">
              Minta revisi
            </SubmitButton>
            <button type="button" onClick={() => setMode("")} className="btn-ghost py-2 text-sm">
              Tidak jadi
            </button>
          </div>
        </form>
      )}
      {mode === "cancel" && <CancelMoneyForm id={p.id} askWho={p.own ? null : p.who} onClose={() => setMode("")} />}
      {mode === "" && (
        <div className="mt-2 flex items-center gap-2">
          <form action={action} className="flex-1">
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="ok" value="1" />
            <SubmitButton className="btn-primary w-full py-2 text-sm" pendingText="…">
              ACC
            </SubmitButton>
          </form>
          <button type="button" onClick={() => setMode("fix")} className="btn-ghost flex-1 px-3 py-2 text-sm">
            Minta revisi
          </button>
          <button type="button" onClick={() => setMode("cancel")} className="px-2 py-2 text-sm font-semibold text-muted hover:text-danger">
            Batalkan
          </button>
        </div>
      )}
      <FormMessage state={state} />
    </li>
  );
}

/** Sudah di-ACC: catatannya di buku ikut dihapus kalau dibatalkan. */
function DoneRow({ p }: { p: PendingMoney }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-xl bg-white p-3 ring-1 ring-line">
      <Head p={p} />
      <p className="flex items-center justify-between gap-3 text-xs text-muted">
        <span>
          {p.who} · {p.ws_name} · {dayOf(p)}
        </span>
        {!open && !p.cancel_ask && (
          <button type="button" onClick={() => setOpen(true)} className="py-1 font-semibold text-muted hover:text-danger">
            Batalkan
          </button>
        )}
      </p>
      <CancelTalk p={p} />
      {open && (
        <>
          <p className="mt-2 text-xs text-muted">Catatannya di keuangan ikut dihapus. Kalau uangnya sudah disetor ke usaha, hapus dulu catatan setorannya.</p>
          <CancelMoneyForm id={p.id} askWho={p.own ? null : p.who} onClose={() => setOpen(false)} />
        </>
      )}
    </li>
  );
}

/** Di keuangan usaha: uang yang sudah dilaporkan tim tapi belum di-ACC. Hanya info. */
export function WaitingMoney({ items }: { items: PendingMoney[] }) {
  if (!items.length) return null;
  const by = new Map<string, PendingMoney[]>();
  for (const p of items) {
    const k = `${p.route ?? "QRIS"} · ${p.mine ? "Anda" : p.holder}`;
    by.set(k, [...(by.get(k) ?? []), p]);
  }
  return (
    <section className="mt-3 rounded-2xl border border-line bg-white p-4">
      <p className="text-sm font-bold text-heading">
        ⏳ Menunggu ACC: <Totals items={items} />
      </p>
      <p className="text-xs text-muted">Sudah dilaporkan tim, belum dicek. Belum masuk omzet dan saldo.</p>
      <ul className="mt-2 space-y-1 text-sm">
        {[...by].map(([k, l]) => (
          <li key={k} className="flex items-center justify-between gap-3">
            <span className="text-ink">{k}</span>
            <b className="shrink-0">
              <Totals items={l} />
            </b>
          </li>
        ))}
      </ul>
    </section>
  );
}
