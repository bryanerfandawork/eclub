"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useActionState } from "@/lib/action-state";
import { addDebt, collectDebt, payDebt, setDebtLeft } from "@/app/actions/debts";
import { deleteBookDebt, payBookDebt, setBookDebtLeft } from "@/app/actions/book-debts";
import { deleteAsset } from "@/app/actions/networth";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { useCheer } from "@/components/toast";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";
import { HIGH_COST, LEND_PARTIES, PARTIES, dueAmount, dueLabel, nextDue, partyOf, remindText, type Debt } from "@/lib/debts";

export type PocketOpt = { id: string; name: string; balance: number; /** Kantong pribadi di halaman buku usaha: jadi talangan / uang usaha di pribadi. */ personal?: boolean };
const rp = (n: number) => `Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;
const TONE = { danger: "bg-danger/10 text-danger", warn: "bg-gold-soft text-heading", muted: "bg-paper text-muted" } as const;

export function PocketSelect({ pockets, label, lend }: { pockets: PocketOpt[]; label: string; lend?: boolean }) {
  const [id, setId] = useState(pockets[0]?.id ?? "");
  const pick = pockets.find((p) => p.id === id);
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted">{label}</span>
      <select name="pocket_id" className="input mt-1" value={id} onChange={(e) => setId(e.target.value)}>
        {pockets.map((p) => (
          <option key={p.id} value={p.id}>
            {p.personal ? "Pribadi: " : ""}{p.name} · {rp(p.balance)}
          </option>
        ))}
      </select>
      {pick?.personal && <span className="mt-1 block text-[11px] text-muted">{lend ? "Tercatat sebagai uang usaha di kantong pribadi Anda, bisa disetor nanti." : "Tercatat sebagai talangan: usaha berutang ke Anda sebesar ini."}</span>}
    </label>
  );
}

/** Satu tagihan atau piutang (pribadi atau milik buku usaha): bayar / terima pembayaran / ingatkan / ubah sisa. */
export function DebtRow({ d, today, pockets, myName, waLocked }: { d: Debt; today: string; pockets: PocketOpt[]; myName: string; /** Tagih lewat WA khusus Plus (buku usaha). */ waLocked?: boolean }) {
  const lend = d.kind === "receivable";
  const book = !!d.book_id;
  const loan = !book || d.debt_kind === "loan";
  const [act, setAct] = useState<"" | "pay" | "left">("");
  const [s1, fPay] = useActionState<FormState, FormData>(book ? payBookDebt : lend ? collectDebt : payDebt, {});
  useCheer(s1, "uang");
  const [s2, fLeft] = useActionState<FormState, FormData>(book ? setBookDebtLeft : setDebtLeft, {});
  const [split, setSplit] = useState(false);
  const p = partyOf(d.party_type);
  const due = nextDue(d, today);
  const lbl = dueLabel(due, today);
  const progress = d.tenor ? Math.round(((d.paid_count ?? 0) / d.tenor) * 100) : d.principal ? Math.round((1 - d.value / d.principal) * 100) : null;
  const wa = d.party_wa ? `https://wa.me/${d.party_wa.replace(/^0/, "62").replace(/[^\d]/g, "")}?text=${encodeURIComponent(remindText(d, myName))}` : null;
  useEffect(() => {
    if (s1?.message || s2?.message) setAct("");
  }, [s1, s2]);
  return (
    <li className="py-3.5">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-xl">{p.emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm font-semibold text-heading">{d.name}</span>
          <span className="block text-xs text-muted">
            {[d.party_name && d.party_name !== d.name ? d.party_name : p.label, d.installment ? `${rp(d.installment)}/bln` : null, d.due_day ? `tiap tgl ${d.due_day}` : null, d.tenor ? `${d.paid_count ?? 0}/${d.tenor} kali` : null, d.rate ? `${String(d.rate).replace(".", ",")}%/thn` : null]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <span className="mt-1 flex flex-wrap gap-1">
            {lbl && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[lbl.tone]}`}>{lend ? (lbl.tone === "muted" ? `Janji bayar ${lbl.text}` : lbl.text.replace("Jatuh tempo", "Jadwal bayar")) : lbl.text}</span>}
            {!lend && HIGH_COST.has(d.party_type ?? "") && <span className="rounded-full bg-danger/10 px-2 py-0.5 text-[11px] font-semibold text-danger">Bunga tinggi: lunasi dulu</span>}
          </span>
        </span>
        <span className="text-right">
          <span className={`block text-sm font-bold ${lend ? "text-success" : "text-danger"}`}>{rp(d.value)}</span>
          <span className="block text-[11px] text-muted">{!lend ? (d.principal && d.principal > d.value ? `sisa dari ${rp(d.principal)}` : "belum dibayar") : loan ? "belum kembali" : d.principal && d.principal > d.value ? `sisa dari ${rp(d.principal)}` : "belum diterima"}</span>
        </span>
      </div>
      {progress != null && progress > 0 && (
        <div className="mt-2 ml-[52px] h-1.5 overflow-hidden rounded-full bg-paper">
          <div className="h-full rounded-full bg-success" style={{ width: `${Math.min(100, progress)}%` }} />
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5 pl-[52px]">
        <button type="button" onClick={() => setAct(act === "pay" ? "" : "pay")} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${act === "pay" ? "border-brand bg-brand text-white" : "border-line text-ink hover:bg-paper"}`}>
          {lend ? "💵 Terima pembayaran" : "✅ Bayar"}
        </button>
        {wa && lend && waLocked && (
          <Link href="/paket" className="rounded-full border border-gold bg-gold-soft/50 px-2.5 py-1 text-[11px] font-semibold text-heading">🔒 Tagih lewat WA (Plus)</Link>
        )}
        {wa && (lend || !book) && !waLocked && (
          <a href={wa} target="_blank" rel="noreferrer" className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-paper">
            💬 {book ? "Tagih lewat WA" : "Ingatkan lewat WA"}
          </a>
        )}
        {d.order_id && (
          <Link href={`/bisnis/pesanan/${d.order_id}`} className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-paper">Lihat pesanan</Link>
        )}
        <button type="button" onClick={() => setAct(act === "left" ? "" : "left")} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${act === "left" ? "border-brand bg-brand text-white" : "border-line text-ink hover:bg-paper"}`}>
          {book ? "Ubah" : "Ubah sisa"}
        </button>
        <form action={book ? deleteBookDebt : deleteAsset} data-confirm="Yakin hapus catatan ini? Riwayat transaksi di kantong tetap ada.">
          <input type="hidden" name="id" value={d.id} />
          <button className="rounded-full px-2.5 py-1 text-[11px] text-muted hover:text-danger">
            Hapus
          </button>
        </form>
      </div>
      {act === "pay" && (
        <form action={fPay} className="mt-2 ml-[52px] space-y-2 rounded-2xl bg-paper p-3">
          <input type="hidden" name="id" value={d.id} />
          <label className="block">
            <span className="text-xs text-muted">{lend ? "Uang yang diterima" : "Total yang dibayar"}</span>
            <MoneyInput name="amount" defaultValue={dueAmount(d)} />
          </label>
          {!lend && loan &&
            (split ? (
              <label className="block">
                <span className="text-xs text-muted">Bunga / denda / biaya di dalamnya</span>
                <MoneyInput name="interest" />
                <span className="mt-0.5 block text-[11px] text-muted">Bagian ini dicatat sebagai pengeluaran. Sisanya mengurangi utang pokok.</span>
              </label>
            ) : (
              <button type="button" onClick={() => setSplit(true)} className="text-[11px] font-semibold text-brand">+ Ada bunga / denda di dalamnya?</button>
            ))}
          <PocketSelect pockets={pockets} label={lend ? "Masuk ke kantong" : "Dibayar dari kantong"} lend={lend} />
          {book && (
            <label className="block">
              <span className="text-xs text-muted">Tanggal</span>
              <input type="date" name="date" defaultValue={today} max={today} className="input mt-1" />
            </label>
          )}
          <FormMessage state={s1} />
          <SubmitButton className="btn-primary w-full py-2">Simpan</SubmitButton>
        </form>
      )}
      {act === "left" && (
        <form action={fLeft} className="mt-2 ml-[52px] space-y-2 rounded-2xl bg-paper p-3">
          <input type="hidden" name="id" value={d.id} />
          <label className="block">
            <span className="text-xs text-muted">{lend ? "Sisa yang belum kembali" : "Sisa utang sekarang (cek di aplikasi/tagihan)"}</span>
            <MoneyInput name="value" defaultValue={d.value} />
          </label>
          {book && (
            <div className="grid grid-cols-2 gap-2">
              {!d.due_day && (
                <label className="block">
                  <span className="text-xs text-muted">Jatuh tempo</span>
                  <input type="date" name="due_date" defaultValue={d.maturity_date ?? ""} className="input mt-1" />
                </label>
              )}
              <label className="block">
                <span className="text-xs text-muted">Nomor WA</span>
                <input name="party_wa" inputMode="tel" defaultValue={d.party_wa ?? ""} className="input mt-1" placeholder="08…" />
              </label>
            </div>
          )}
          <p className="text-[11px] text-muted">{lend ? "Isi 0 bila sudah lunas atau diikhlaskan." : "Isi 0 bila sudah lunas."}</p>
          <FormMessage state={s2} />
          <SubmitButton className="btn-primary w-full py-2">Simpan</SubmitButton>
        </form>
      )}
    </li>
  );
}

/** Catat tagihan baru (saya berutang) atau piutang (saya meminjamkan). */
export function AddDebt({ pockets, locked, start }: { pockets: PocketOpt[]; locked: string | null; start?: "owe" | "lend" }) {
  const [state, action] = useActionState<FormState, FormData>(addDebt, {});
  const [open, setOpen] = useState(!!start);
  const [dir, setDir] = useState<"owe" | "lend">(start ?? "owe");
  const [party, setParty] = useState<string>("bank");
  const [monthly, setMonthly] = useState(true);
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (state?.message) setOpen(false);
  }, [state]);
  if (!open)
    return (
      <div className="space-y-2">
        <button type="button" onClick={() => setOpen(true)} className="btn-primary w-full py-3">
          + Catat tagihan atau piutang
        </button>
        {state?.message && <FormMessage state={state} />}
      </div>
    );
  if (locked)
    return (
      <div className="rounded-2xl border border-gold bg-gold-soft/50 p-4 text-sm">
        <p className="text-heading">{locked}</p>
        <a href="/paket" className="btn-gold mt-3 w-full">Lihat Plus</a>
      </div>
    );
  const parties = PARTIES.filter((p) => dir === "owe" || LEND_PARTIES.includes(p.key));
  return (
    <form action={action} className="space-y-3 rounded-3xl border border-line bg-paper p-4">
      <input type="hidden" name="dir" value={dir} />
      <input type="hidden" name="party_type" value={party} />
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1">
        {(
          [
            ["owe", "🧾 Saya berutang"],
            ["lend", "🤲 Saya meminjamkan"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setDir(k);
              setParty(k === "owe" ? "bank" : "teman");
              setMonthly(k === "owe");
            }}
            className={`rounded-xl py-2 text-sm font-semibold ${dir === k ? "bg-brand text-white" : "text-muted"}`}
          >
            {l}
          </button>
        ))}
      </div>
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">{dir === "owe" ? "Utang ke mana?" : "Dipinjam siapa?"}</p>
        <div className="flex flex-wrap gap-1.5">
          {parties.map((p) => (
            <button key={p.key} type="button" onClick={() => setParty(p.key)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${party === p.key ? "border-brand bg-white text-heading" : "border-line bg-white/60 text-ink"}`}>
              {p.emoji} {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <input name="party_name" maxLength={60} className="input" placeholder={dir === "lend" ? "Nama orangnya, misal: Andi" : party === "keluarga" || party === "teman" ? "Nama orangnya" : "Nama bank / aplikasi, misal: BRI, Kredivo"} />
        <input name="name" maxLength={60} className="input" placeholder={dir === "owe" ? "Untuk apa? misal: KPR rumah, cicilan HP" : "Keterangan (opsional)"} />
      </div>
      <label className="block">
        <span className="text-xs font-medium text-muted">{dir === "owe" ? (fresh ? "Uang pinjaman yang diterima" : "Sisa yang harus dibayar") : "Uang yang dipinjamkan (belum kembali)"}</span>
        <MoneyInput name="amount" />
      </label>

      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 text-xs">
        <button type="button" onClick={() => setMonthly(true)} className={`rounded-xl py-2 font-semibold ${monthly ? "bg-paper text-heading" : "text-muted"}`}>
          📅 Dicicil tiap bulan
        </button>
        <button type="button" onClick={() => setMonthly(false)} className={`rounded-xl py-2 font-semibold ${!monthly ? "bg-paper text-heading" : "text-muted"}`}>
          🗓️ Sekali bayar
        </button>
      </div>
      {monthly ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="col-span-2 block">
            <span className="text-xs text-muted">{dir === "owe" ? "Cicilan / tagihan per bulan" : "Dibayar per bulan"}</span>
            <MoneyInput name="installment" />
          </label>
          <label className="block">
            <span className="text-xs text-muted">Jatuh tempo tiap tanggal</span>
            <input name="due_day" type="number" min={1} max={31} inputMode="numeric" className="input mt-1" placeholder="Misal 25" required />
          </label>
          <label className="block">
            <span className="text-xs text-muted">Lama cicilan (bulan)</span>
            <input name="tenor" type="number" min={1} max={480} inputMode="numeric" className="input mt-1" placeholder="Misal 12" />
          </label>
          <label className="col-span-2 block">
            <span className="text-xs text-muted">Sudah dibayar berapa kali? (opsional)</span>
            <input name="paid_count" type="number" min={0} max={480} inputMode="numeric" className="input mt-1" placeholder="0" />
          </label>
        </div>
      ) : (
        <label className="block">
          <span className="text-xs text-muted">{dir === "owe" ? "Tanggal jatuh tempo (opsional)" : "Janji dibayar tanggal (opsional)"}</span>
          <input name="due_date" type="date" className="input mt-1" />
        </label>
      )}
      {dir === "owe" ? (
        <label className="block">
          <span className="text-xs text-muted">Bunga % per tahun (opsional)</span>
          <input name="rate" inputMode="decimal" className="input mt-1" placeholder="Misal 12" />
        </label>
      ) : (
        <label className="block">
          <span className="text-xs text-muted">Nomor WA (opsional, untuk mengingatkan dengan sopan)</span>
          <input name="party_wa" inputMode="tel" className="input mt-1" placeholder="08…" />
        </label>
      )}
      <label className="flex items-start gap-2.5 rounded-xl bg-white p-3 text-sm">
        <input type="checkbox" name="fresh" checked={fresh} onChange={(e) => setFresh(e.target.checked)} className="mt-0.5 h-4 w-4" />
        <span>
          <b className="block text-heading">{dir === "owe" ? "Uangnya baru saya terima" : "Uangnya baru saya pinjamkan"}</b>
          <span className="text-xs text-muted">{dir === "owe" ? "Saldo kantong bertambah. Bukan pemasukan, karena nanti harus dikembalikan." : "Saldo kantong berkurang. Bukan pengeluaran, karena uangnya akan kembali."}</span>
        </span>
      </label>
      {fresh && <PocketSelect pockets={pockets} label={dir === "owe" ? "Masuk ke kantong" : "Diambil dari kantong"} />}
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton className="btn-primary flex-1 py-2.5">Simpan</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
          Batal
        </button>
      </div>
    </form>
  );
}
