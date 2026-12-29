"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { saveSlip } from "@/app/actions/gaji";
import { DEDUCT_LABELS, EARN_LABELS, sumLines, type PayLine, type PaySlip, type PaySuggest } from "@/lib/payroll";

const rp = (n: number) => `${n < 0 ? "-" : ""}Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;

/** Ubah isi satu slip (draf). Saran hanya bantuan: ketuk untuk menambah baris, nominal tetap diisi sendiri. */
export function SlipEditor({ slip, hint, kasbon = 0 }: { slip: PaySlip; hint?: PaySuggest; /** Sisa kasbon di Tagihan & Piutang (SQL 132). */ kasbon?: number }) {
  const [lines, setLines] = useState<PayLine[]>(slip.lines);
  const [note, setNote] = useState(slip.note ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const t = sumLines(lines);
  const set = (i: number, p: Partial<PayLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const add = (kind: PayLine["kind"], label: string, amount = 0) => setLines((ls) => [...ls, { kind, label, amount }]);
  const hours = hint ? Math.round(hint.work_minutes / 6) / 10 : 0;
  const shiftHours = Math.round((hint?.shift_minutes || 0) / 6) / 10;
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-bold text-heading">{slip.name}</p>
          <p className="text-xs text-muted">{slip.position || "Karyawan"}</p>
        </div>
        <p className="text-right text-lg font-extrabold text-brand">{rp(t.net)}<span className="block text-[11px] font-normal text-muted">gaji bersih</span></p>
      </div>
      {hint && (hours > 0 || !!hint.shift_count || hint.tasks_done > 0 || hint.talangan > 0) && (
        <div className="mt-2 rounded-xl bg-gold-soft px-3 py-2 text-xs text-heading">
          <b>Saran dari data bulan ini:</b> {hours > 0 && `${hours} jam kerja tercatat`}{hours > 0 && hint.tasks_done > 0 && " · "}{hint.tasks_done > 0 && `${hint.tasks_done} tugas selesai`}
          {!!hint.shift_count && <span className="block">🕒 {hint.shift_count} shift, {shiftHours} jam{hint.shift_late ? `, ${hint.shift_late}x terlambat` : ""}</span>}
          {!!hint.shift_count && hours > 0 && <span className="block text-muted">Jam kerja dari tugas bisa terjadi di dalam jam shift. Pakai salah satu supaya tidak dibayar dobel.</span>}
          {hint.talangan > 0 && <> · talangan belum diganti {rp(hint.talangan)}</>}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {!!hint.shift_count && <button type="button" onClick={() => add("earn", `Upah ${hint.shift_count} shift (${shiftHours} jam)`)} className="rounded-full bg-white px-2 py-0.5 font-semibold text-brand">+ Upah shift</button>}
            {hours > 0 && <button type="button" onClick={() => add("earn", `Lembur`)} className="rounded-full bg-white px-2 py-0.5 font-semibold text-brand">+ Lembur</button>}
            {hint.tasks_done > 0 && <button type="button" onClick={() => add("earn", `Bonus ${hint.tasks_done} tugas selesai`)} className="rounded-full bg-white px-2 py-0.5 font-semibold text-brand">+ Bonus tugas</button>}
            {hint.talangan > 0 && <button type="button" onClick={() => add("earn", "Ganti talangan", hint.talangan)} className="rounded-full bg-white px-2 py-0.5 font-semibold text-brand">+ Ganti talangan</button>}
          </div>
        </div>
      )}
      {kasbon > 0 && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2 text-xs text-heading">
          <span>Sisa kasbon <b>{rp(kasbon)}</b>. Setelah dipotong dan gajinya dibayar, sisanya berkurang sendiri.</span>
          {!lines.some((l) => l.kind === "deduct" && l.label.trim().toLowerCase() === "kasbon") && <button type="button" onClick={() => add("deduct", "Kasbon", Math.min(kasbon, Math.max(0, t.net)))} className="rounded-full bg-white px-2.5 py-1 font-semibold text-brand">+ Potong kasbon</button>}
        </div>
      )}
      <ul className="mt-3 space-y-2">
        {lines.map((l, i) => (
          <li key={i} className="flex items-center gap-2">
            <select value={l.kind} onChange={(e) => set(i, { kind: e.target.value as PayLine["kind"] })} className={`input w-24 px-2 text-xs ${l.kind === "deduct" ? "text-danger" : "text-success"}`}>
              <option value="earn">+ Terima</option>
              <option value="deduct">− Potong</option>
            </select>
            <input value={l.label} onChange={(e) => set(i, { label: e.target.value })} list={l.kind === "deduct" ? "pay-deduct" : "pay-earn"} className="input min-w-0 flex-1 text-sm" placeholder="Keterangan" />
            <input value={l.amount || ""} onChange={(e) => set(i, { amount: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })} inputMode="numeric" className="input w-28 shrink-0 text-right text-sm" placeholder="0" />
            <button type="button" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} aria-label="Hapus baris" className="text-muted hover:text-danger"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
      <datalist id="pay-earn">{EARN_LABELS.map((x) => <option key={x} value={x} />)}</datalist>
      <datalist id="pay-deduct">{DEDUCT_LABELS.map((x) => <option key={x} value={x} />)}</datalist>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        <button type="button" onClick={() => add("earn", "")} className="flex items-center gap-1 font-semibold text-success"><Plus className="h-3 w-3" /> Pendapatan</button>
        <button type="button" onClick={() => add("deduct", "")} className="flex items-center gap-1 font-semibold text-danger"><Plus className="h-3 w-3" /> Potongan (kasbon, PPh 21, BPJS)</button>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan di slip (opsional)" className="input mt-3 text-sm" maxLength={300} />
      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted">
        <span>Terima {rp(t.gross)} · potong {rp(t.deduct)}</span>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const r = await saveSlip({ id: slip.id, lines, note });
            setBusy(false);
            setMsg(r.error ?? "Tersimpan ✓");
          }}
          className="btn-primary text-sm"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Simpan slip
        </button>
      </div>
      {msg && <p className={`mt-1 text-right text-xs ${msg.includes("✓") ? "text-success" : "text-danger"}`}>{msg}</p>}
    </div>
  );
}
