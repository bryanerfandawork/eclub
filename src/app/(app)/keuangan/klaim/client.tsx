"use client";

import { useActionState } from "@/lib/action-state";
import { useState } from "react";
import { returnCapital, setOwnKind } from "@/app/actions/networth";
import { SubmitButton } from "@/components/submit-button";
import { MoneyInput } from "@/components/money-input";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

type PocketOpt = { id: string; name: string };

/** cost = talangan (belanja), loan = pinjaman, capital = modal, move = pindah dana saja. fixed = tidak bisa diganti. */
export type OwnRow = { id: string; tx: string | null; now: "cost" | "loan" | "capital" | "move" | "pass" | "fixed"; title: string; sub: string; proof?: string | null; amount: number; minus?: boolean };
type Target = "loan" | "capital" | "move" | "pass";
const TARGETS: { k: Target; label: string; desc: string }[] = [
  { k: "move", label: "🔁 Pindah dana saja", desc: "Tidak ditagih, bukan modal" },
  { k: "pass", label: "📨 Uang lewat", desc: "Uang orang lain, hanya lewat di rekening Anda" },
  { k: "loan", label: "🤝 Pinjaman", desc: "Usaha harus mengembalikan" },
  { k: "capital", label: "🌱 Modal", desc: "Tidak ditagih, tercatat sebagai modal saya" },
];
const rp = (n: number) => `${n < 0 ? "−" : ""}Rp${Math.abs(n).toLocaleString("id-ID")}`;
const inDebt = (k: OwnRow["now"]) => k === "cost" || k === "loan";

/**
 * Daftar uang pribadi di usaha yang jenisnya bisa diganti langsung: tekan Ubah jenis, centang, pilih, lihat akibatnya, simpan.
 * Saldo kantong dan biaya usaha tidak berubah (SQL 127).
 */
export function OwnList({ rows, debt, capital, business, outside }: { rows: OwnRow[]; /** Utang buku ke saya sekarang. */ debt: number; /** Modal saya sekarang. */ capital: number; business: boolean; /** Buku orang lain / hanya dikelola: kekayaan ikut berubah. */ outside: boolean }) {
  const [on, setOn] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [to, setTo] = useState<Target | "">("");
  const [state, action] = useActionState<FormState, FormData>(async (prev, fd) => {
    const r = await setOwnKind(prev, fd);
    if (r?.message) {
      setPicked([]);
      setTo("");
      setOn(false);
    }
    return r;
  }, {});
  const can = (r: OwnRow) => r.now !== "fixed" && !!r.tx;
  const chosen = rows.filter((r) => can(r) && picked.includes(r.id));
  const changed = to ? chosen.filter((r) => r.now !== to) : [];
  const sum = (list: OwnRow[]) => list.reduce((n, r) => n + r.amount, 0);
  const debtAfter = debt + (to === "loan" ? sum(changed.filter((r) => !inDebt(r.now))) : -sum(changed.filter((r) => inDebt(r.now))));
  const capAfter = capital + (to === "capital" ? sum(changed) : -sum(changed.filter((r) => r.now === "capital")));
  const costs = changed.some((r) => r.now === "cost");
  const wealth = debtAfter + capAfter - debt - capital;
  const line = (label: string, a: number, b: number) => a !== b && (
    <p className="flex flex-wrap justify-between gap-x-3"><span className="text-muted">{label}</span><span className="font-semibold text-heading">{rp(a)} → {rp(b)}</span></p>
  );
  return (
    <form action={action} className="mt-3">
      {rows.some(can) && (
        <button type="button" onClick={() => { setOn(!on); setPicked([]); setTo(""); }} className="w-full rounded-2xl border border-brand px-4 py-2.5 text-sm font-semibold text-brand">
          {on ? "Batal" : "✏️ Ubah jenis catatan"}
        </button>
      )}
      {on && <p className="mt-2 text-sm text-heading">1. Centang catatan yang mau diubah.</p>}
      <ul className="mt-1 divide-y divide-line">
        {rows.map((r) => {
          const text = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words text-heading">{r.title}</span>
                <span className="block text-xs text-muted">{r.sub}{!on && r.proof && <> · <a href={r.proof} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand">📎 Bukti</a></>}</span>
              </span>
              <b className={`whitespace-nowrap ${r.minus ? "text-success" : "text-heading"}`}>{r.minus ? "−" : ""}{rp(r.amount)}</b>
            </>
          );
          return (
            <li key={r.id}>
              {on && can(r) ? (
                <label className="flex cursor-pointer items-center gap-3 py-3 text-sm">
                  <input type="checkbox" name="tx" value={r.tx!} checked={picked.includes(r.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, r.id] : picked.filter((x) => x !== r.id))} className="h-6 w-6 shrink-0 accent-brand" />
                  {text}
                </label>
              ) : (
                <div className={`flex items-start justify-between gap-3 py-2.5 text-sm ${on ? "opacity-40" : ""}`}>{text}</div>
              )}
            </li>
          );
        })}
      </ul>
      {on && chosen.length > 0 && (
        <div className="mt-3 rounded-2xl bg-paper p-4">
          <input type="hidden" name="to" value={to} />
          <p className="text-sm text-heading">2. {chosen.length} catatan ({rp(sum(chosen))}) ini sebenarnya apa?</p>
          <div className="mt-2 grid gap-2">
            {TARGETS.filter((t) => business || t.k !== "capital").filter((t) => chosen.some((r) => r.now !== t.k)).map((t) => (
              <button key={t.k} type="button" aria-pressed={to === t.k} onClick={() => setTo(t.k)} className={`rounded-2xl border bg-white p-3 text-left ${to === t.k ? "border-brand ring-1 ring-brand" : "border-line"}`}>
                <span className="block text-sm font-semibold text-heading">{t.label}</span>
                <span className="block text-xs text-muted">{t.desc}</span>
              </button>
            ))}
          </div>
          {to && changed.length > 0 && (
            <div className="mt-3 space-y-1.5 text-sm">
              <p className="font-semibold text-heading">3. Akibatnya</p>
              {line("Utang usaha ke Anda", debt, debtAfter)}
              {line("Modal Anda", capital, capAfter)}
              {debt === debtAfter && capital === capAfter && <p className="text-muted">Utang usaha ke Anda tetap {rp(debt)}.</p>}
              <p className="text-xs text-muted">Saldo kantong dan biaya usaha tidak berubah.{costs && " Pengeluarannya tetap tercatat di buku usaha; uang Anda dicatat masuk ke kantong usaha untuk membayarnya."}{outside && wealth < 0 && ` Kekayaan bersih Anda turun ${rp(-wealth)}, karena uang itu tidak lagi ditagih.`}</p>
              {debtAfter < 0 || capAfter < 0 ? (
                <p className="rounded-xl bg-danger/10 p-2.5 text-xs text-danger">Sebagian uang ini sudah pernah dikembalikan usaha, jadi tidak bisa diubah semua. Kurangi centangnya.</p>
              ) : (
                <SubmitButton className="btn-primary mt-1 w-full py-3">Simpan</SubmitButton>
              )}
            </div>
          )}
        </div>
      )}
      <FormMessage state={state} />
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
