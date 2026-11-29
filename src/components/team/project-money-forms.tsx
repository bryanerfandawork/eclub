"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { addCost, addPayment, createProject, markReminded, saveDeal, saveDreamSplit, saveReminder, saveToDreams } from "@/app/actions/project-money";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { rupiah } from "@/lib/format";
import { CLIENT_LABEL, REMINDER_KEYS, reminderText, waLink, type ClientType, type Deal } from "@/lib/project-money";
import type { FormState } from "@/app/actions/auth";

type Opt = { id: string; name: string };

function useReset(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.message) ref.current?.reset();
  }, [state]);
  return ref;
}

const waShow = (wa: string | null) => (wa ? "0" + wa.slice(2) : "");

export function DealForm({ ws, deal }: { ws: string; deal: Deal | null }) {
  const [state, action] = useActionState<FormState, FormData>(saveDeal, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="ws" value={ws} />
      <label className="block">
        <span className="label">Nilai project (yang dijanjikan)</span>
        <MoneyInput name="value" defaultValue={deal?.value ?? 0} placeholder="mis. 4.000.000" />
      </label>
      <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
        <label className="block">
          <span className="label">Dari</span>
          <select name="client_type" defaultValue={deal?.client_type ?? "client"} className="input">
            {(Object.keys(CLIENT_LABEL) as ClientType[]).map((k) => (
              <option key={k} value={k}>
                {CLIENT_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">Nama instansi / klien / kolaborator</span>
          <input name="client_name" defaultValue={deal?.client_name ?? ""} className="input" maxLength={120} placeholder="mis. Dinas Koperasi Kota Jogja" />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label">Nama PIC (yang menghubungi Anda)</span>
          <input name="pic_name" defaultValue={deal?.pic_name ?? ""} className="input" maxLength={80} placeholder="mis. Ibu Rina" />
        </label>
        <label className="block">
          <span className="label">Nomor WA PIC</span>
          <input name="pic_wa" defaultValue={waShow(deal?.pic_wa ?? null)} className="input" inputMode="tel" maxLength={20} placeholder="0812 3456 7890" />
        </label>
      </div>
      <label className="block">
        <span className="label">Perkiraan tanggal dibayar (opsional)</span>
        <input type="date" name="pay_due" defaultValue={deal?.pay_due ?? ""} className="input sm:max-w-xs" />
      </label>
      <SubmitButton>Simpan</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function CostForm({ ws, pockets, categories }: { ws: string; pockets: Opt[]; categories: { key: string; label: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(addCost, undefined);
  const ref = useReset(state);
  return (
    <form ref={ref} action={action} className="mt-3 space-y-2 rounded-2xl bg-paper p-3.5">
      <input type="hidden" name="ws" value={ws} />
      <div className="grid gap-2 sm:grid-cols-2">
        <input name="label" className="input text-sm" placeholder="Biaya, mis. Transport / Tim support / Konsumsi" maxLength={80} required />
        <MoneyInput name="amount" placeholder="Nominal" required />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <select name="category" className="input text-sm" defaultValue="operasional" aria-label="Jenis biaya">
          {categories.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        <select name="pocket_id" className="input text-sm" defaultValue="" aria-label="Sudah dibayar dari kantong">
          <option value="">Perkiraan / belum dibayar</option>
          {pockets.map((p) => (
            <option key={p.id} value={p.id}>
              Sudah dibayar dari {p.name}
            </option>
          ))}
        </select>
      </div>
      <SubmitButton className="btn-primary w-full sm:w-auto">Tambah biaya</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function PaymentForm({ ws, pockets, left, today }: { ws: string; pockets: Opt[]; left: number; today: string }) {
  const [state, action] = useActionState<FormState, FormData>(addPayment, undefined);
  const ref = useReset(state);
  return (
    <form ref={ref} action={action} className="mt-3 space-y-2 rounded-2xl bg-paper p-3.5">
      <input type="hidden" name="ws" value={ws} />
      <div className="grid gap-2 sm:grid-cols-2">
        <MoneyInput name="amount" defaultValue={left > 0 ? left : undefined} placeholder="Nominal diterima" required />
        <input type="date" name="paid_on" defaultValue={today} className="input text-sm" aria-label="Tanggal diterima" />
      </div>
      <select name="pocket_id" className="input text-sm" required defaultValue="">
        <option value="" disabled>
          Masuk ke kantong mana?
        </option>
        {pockets.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <input name="note" className="input text-sm" placeholder="Catatan (opsional), mis. DP 50%" maxLength={200} />
      <SubmitButton className="btn-primary w-full sm:w-auto">Catat pembayaran</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

type DreamOpt = { id: string; name: string; hint: string };

export function DreamSplitForm({ ws, net, dreams, current, suggestion }: { ws: string; net: number; dreams: DreamOpt[]; current: { dream_id: string; amount: number }[]; suggestion: { dream_id: string; amount: number; why: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveDreamSplit, undefined);
  const start = current.length ? current : [{ dream_id: "", amount: 0 }];
  const [rows, setRows] = useState(start.map((r, i) => ({ ...r, k: i })));
  const [key, setKey] = useState(0);
  const total = rows.reduce((n, r) => n + (r.amount || 0), 0);
  const diff = net - total;
  const use = (list: { dream_id: string; amount: number }[]) => {
    setRows(list.map((r, i) => ({ ...r, k: i })));
    setKey((k) => k + 1);
  };
  return (
    <form action={action} className="space-y-2" key={key}>
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="net" value={net} />
      {suggestion.length > 0 && (
        <div className="rounded-xl border border-gold/50 bg-gold-soft p-3 text-sm">
          <p className="font-semibold text-heading">💡 Saran EClub</p>
          <ul className="mt-1 space-y-0.5 text-ink">
            {suggestion.map((s) => (
              <li key={s.dream_id}>
                {dreams.find((d) => d.id === s.dream_id)?.name}: <b>{rupiah(s.amount)}</b> <span className="text-xs text-muted">({s.why})</span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => use(suggestion)} className="mt-2 text-xs font-bold text-brand">
            Pakai saran ini ›
          </button>
        </div>
      )}
      {rows.map((r, i) => (
        <div key={r.k} className="flex gap-2">
          <select
            name="dream_id"
            defaultValue={r.dream_id}
            onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, dream_id: e.target.value } : y)))}
            className="input min-w-0 flex-1 text-sm"
          >
            <option value="">Pilih mimpi</option>
            {dreams.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} {d.hint}
              </option>
            ))}
          </select>
          <div className="w-40 shrink-0">
            <MoneyInput name="amount" defaultValue={r.amount} onValue={(n) => setRows((x) => x.map((y, j) => (j === i ? { ...y, amount: n } : y)))} />
          </div>
          {rows.length > 1 && (
            <button type="button" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} className="px-1 text-muted hover:text-danger" aria-label="Hapus baris">
              ✕
            </button>
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        {rows.length < dreams.length && (
          <button type="button" onClick={() => setRows((x) => [...x, { dream_id: "", amount: Math.max(0, diff), k: Date.now() }])} className="font-semibold text-brand">
            + Mimpi lain
          </button>
        )}
        <span className={`ml-auto font-semibold ${diff === 0 ? "text-success" : "text-danger"}`}>
          Total {rupiah(total)} {diff === 0 ? "✓ pas" : diff > 0 ? `· kurang ${rupiah(diff)}` : `· lebih ${rupiah(-diff)}`}
        </span>
      </div>
      <SubmitButton>Simpan pembagian</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function SaveDreamsForm({ ws, pockets }: { ws: string; pockets: Opt[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveToDreams, undefined);
  return (
    <form action={action} className="mt-3 space-y-2 rounded-2xl border border-gold/50 bg-gold-soft p-3.5">
      <input type="hidden" name="ws" value={ws} />
      <p className="text-sm font-semibold text-heading">Project sudah lunas. Sisihkan laba ke tabungan mimpi sekarang?</p>
      <select name="pocket_id" className="input text-sm" required defaultValue="">
        <option value="" disabled>
          Disimpan di kantong mana?
        </option>
        {pockets.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <SubmitButton className="btn-primary w-full sm:w-auto">Sisihkan ke mimpi</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

/** Template pengingat + pratinjau + tombol buka WhatsApp. */
export function ReminderBox({
  ws,
  template,
  vars,
  wa,
}: {
  ws: string;
  template: string | null;
  vars: Parameters<typeof reminderText>[1];
  wa: string | null;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveReminder, undefined);
  const [tpl, setTpl] = useState(template ?? "");
  const text = reminderText(tpl, vars);
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-[#e7f7e1] p-3.5 text-sm whitespace-pre-line text-ink">{text}</div>
      {wa ? (
        <a href={waLink(wa, text)} target="_blank" rel="noopener noreferrer" onClick={() => void markReminded(ws)} className="btn-primary w-full justify-center sm:w-auto">
          <MessageCircle className="h-4 w-4" /> Ingatkan pembayaran via WA
        </a>
      ) : (
        <p className="text-sm font-semibold text-danger">Isi nomor WA PIC di bagian Klien dulu.</p>
      )}
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-brand">Ubah template pesan</summary>
        <form action={action} className="mt-2 space-y-2">
          <input type="hidden" name="ws" value={ws} />
          <textarea name="reminder_template" rows={9} value={tpl} onChange={(e) => setTpl(e.target.value)} className="input text-sm" maxLength={1500} placeholder="Kosongkan untuk memakai pesan otomatis EClub." />
          <p className="text-[11px] text-muted">Kata yang otomatis terisi: {REMINDER_KEYS.join(" ")}</p>
          <div className="flex flex-wrap gap-2">
            <SubmitButton className="btn-ghost text-sm">Simpan template</SubmitButton>
            <button type="button" onClick={() => setTpl("")} className="text-xs font-semibold text-muted">
              Kembali ke pesan otomatis
            </button>
          </div>
          <FormMessage state={state} />
        </form>
      </details>
    </div>
  );
}

/** Buat project baru dari menu Keuangan (sekaligus ruang kerja Project + data klien). */
export function NewProjectForm() {
  const [state, action] = useActionState<FormState, FormData>(createProject, undefined);
  return (
    <form action={action} className="space-y-3">
      <label className="block">
        <span className="label">Nama project</span>
        <input name="name" className="input" maxLength={60} required placeholder="mis. Pelatihan UMKM Kota Jogja / Wedding Andi & Sari" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label">Nilai project</span>
          <MoneyInput name="value" placeholder="mis. 4.000.000" />
        </label>
        <label className="block">
          <span className="label">Tanggal selesai (opsional)</span>
          <input type="date" name="end_date" className="input" />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
        <select name="client_type" defaultValue="client" className="input" aria-label="Jenis">
          {(Object.keys(CLIENT_LABEL) as ClientType[]).map((k) => (
            <option key={k} value={k}>
              {CLIENT_LABEL[k]}
            </option>
          ))}
        </select>
        <input name="client_name" className="input" maxLength={120} placeholder="Nama instansi / klien / kolaborator" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <input name="pic_name" className="input" maxLength={80} placeholder="Nama PIC" />
        <input name="pic_wa" className="input" inputMode="tel" maxLength={20} placeholder="WA PIC, mis. 0812 3456 7890" />
      </div>
      <SubmitButton>Buat project</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
