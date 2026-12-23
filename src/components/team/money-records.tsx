"use client";

import Link from "next/link";
import { useState } from "react";
import { cancelMoney, replyCancelMoney, reviseMoney } from "@/app/actions/ws-money";
import type { FormState } from "@/app/actions/auth";
import { MoneyRows, type MoneyChoices } from "@/components/team/money-rows";
import { SubmitButton } from "@/components/submit-button";
import { toast } from "@/components/toast";
import { FormMessage } from "@/components/ui";
import { useActionState } from "@/lib/action-state";
import { rupiah, tanggalPendek } from "@/lib/format";
import { safe } from "@/lib/safe-action";
import { routeValue, type TaskMoney } from "@/lib/ws-money";

type Act = (s: FormState, f: FormData) => Promise<FormState>;
/** Baris bisa hilang / tertutup setelah berhasil, jadi kabarnya ditampilkan sebagai toast. */
const withToast =
  (fn: Act, done?: () => void): Act =>
  async (s, f) => {
    const r = await fn(s, f);
    if (r?.message) {
      toast(r.message);
      done?.();
      return undefined;
    }
    return r;
  };

/** Batalkan / tolak satu item. Alasan wajib. askWho terisi = boleh minta persetujuan pembuat laporan dulu. */
export function CancelMoneyForm({ id, askWho, onClose }: { id: string; askWho?: string | null; onClose: () => void }) {
  const [state, action] = useActionState<FormState, FormData>(safe(withToast(cancelMoney, onClose)), undefined);
  const [ask, setAsk] = useState(!!askWho);
  return (
    <form action={action} className="mt-2 space-y-2">
      <input type="hidden" name="id" value={id} />
      <input name="reason" required autoFocus maxLength={200} className="input text-sm" placeholder="Kenapa dibatalkan? mis. Tercatat dua kali" aria-label="Alasan dibatalkan" />
      <input type="hidden" name="ask" value={ask ? "1" : "0"} />
      {askWho && (
        <label className="flex items-start gap-2 text-sm text-ink">
          <input type="checkbox" checked={ask} onChange={(e) => setAsk(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" />
          Minta persetujuan {askWho} dulu
        </label>
      )}
      <div className="flex gap-2">
        <SubmitButton className="btn-primary flex-1 py-2 text-sm" pendingText="Mengirim…">
          {ask ? "Kirim permintaan" : "Batalkan item ini"}
        </SubmitButton>
        <button type="button" onClick={onClose} className="btn-ghost py-2 text-sm">
          Tidak jadi
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/** Daftar item uang yang sudah dilaporkan + statusnya. Pelapor bisa memperbaiki, membatalkan, dan menjawab permintaan pembatalan. */
export function MoneyRecords({
  ws,
  records,
  choices,
  names,
  me,
  manage,
  boss,
  taskTitles,
}: {
  ws: string;
  records: TaskMoney[];
  choices: MoneyChoices | null;
  names: Record<string, string>;
  me: string;
  manage: boolean;
  /** Saya pemilik / pengelola buku keuangannya. */
  boss: boolean;
  taskTitles?: Record<string, string>;
}) {
  return (
    <ul className="space-y-1.5">
      {records.map((r) => (
        <Item key={r.id} ws={ws} r={r} choices={choices} names={names} me={me} manage={manage} boss={r.holder_id ? r.holder_id === me : boss} taskTitle={r.task_id ? taskTitles?.[r.task_id] : undefined} />
      ))}
    </ul>
  );
}

function Item({ ws, r, choices, names, me, manage, boss, taskTitle }: { ws: string; r: TaskMoney; choices: MoneyChoices | null; names: Record<string, string>; me: string; manage: boolean; boss: boolean; taskTitle?: string }) {
  const [mode, setMode] = useState<"" | "edit" | "cancel" | "no">("");
  const [state, action] = useActionState<FormState, FormData>(safe(withToast(reviseMoney, () => setMode(""))), undefined);
  const [reply, replyAction] = useActionState<FormState, FormData>(safe(withToast(replyCancelMoney, () => setMode(""))), undefined);
  const own = r.created_by === me;
  const off = r.status === "cancelled";
  const wait = r.status === "pending";
  const fix = r.status === "rejected";
  const approved = (r.status ?? "recorded") === "recorded" && (!!r.holder_id || !!r.decided_by);
  const gone = (r.status ?? "recorded") === "recorded" && r.tx_id === null;
  const canCancel = !off && (boss || ((own || manage) && !approved));
  const canEdit = own && (wait || fix) && !!choices;
  const who = r.created_by ? (names[r.created_by] ?? "Anggota") : "Anggota";
  const holder = boss ? "Anda, buka menu Keuangan" : r.holder_id ? (names[r.holder_id] ?? "pemegang rekening") : "pengelola keuangan";
  return (
    <li className={`rounded-xl px-3 py-2 text-sm ${fix || (r.cancel_ask && own) ? "bg-gold-soft/70 ring-1 ring-gold" : "bg-paper"}`}>
      <div className="flex items-start gap-2">
        <span className={`font-bold ${off ? "text-muted line-through" : wait || fix ? "text-heading" : r.kind === "in" ? "text-success" : "text-danger"}`}>
          {r.kind === "in" ? "+" : "−"}
          {rupiah(r.amount)}
        </span>
        <span className="min-w-0 flex-1 text-ink">
          <span className="break-words">{r.note ?? "-"}</span>
          <span className="block text-[11px] text-muted">
            {[r.pocket_name ?? "Kantong", who, r.tx_date && tanggalPendek(r.tx_date)].filter(Boolean).join(" · ")}
          </span>
          {r.task_id && taskTitle && (
            <Link href={`/tim/${ws}/tugas/${r.task_id}#uang`} className="block truncate text-[11px] font-semibold text-brand">
              Tugas: {taskTitle} ›
            </Link>
          )}
          {wait && !r.cancel_ask && <span className="block text-[11px] font-semibold text-heading">⏳ Menunggu ACC {holder}</span>}
          {fix && (
            <span className="block text-xs font-semibold text-danger">
              ✏️ Perlu revisi: {r.reason}
            </span>
          )}
          {off && <span className="block text-[11px] text-muted">🚫 Dibatalkan{r.reason ? `: ${r.reason}` : ""}</span>}
          {gone && <span className="block text-[11px] text-muted">Sudah dihapus dari buku</span>}
          {approved && !gone && !r.cancel_ask && <span className="block text-[11px] font-semibold text-success">✓ Sudah di-ACC</span>}
          {r.cancel_ask && <span className="block text-xs font-semibold text-heading">{own ? "❓ Diminta dibatalkan" : `❓ Menunggu jawaban ${who} soal pembatalan`}: {r.cancel_ask}</span>}
          {r.cancel_reply && !off && <span className="block text-[11px] text-muted">✋ {own ? "Anda" : who} tidak setuju dibatalkan: {r.cancel_reply}</span>}
        </span>
      </div>

      {r.cancel_ask && own && !off && mode !== "no" && (
        <div className="mt-2 flex gap-2">
          <form action={replyAction} className="flex-1">
            <input type="hidden" name="id" value={r.id} />
            <input type="hidden" name="ok" value="1" />
            <SubmitButton className="btn-primary w-full py-2 text-sm" pendingText="…">
              Setuju dibatalkan
            </SubmitButton>
          </form>
          <button type="button" onClick={() => setMode("no")} className="btn-ghost bg-white py-2 text-sm">
            Tidak setuju
          </button>
        </div>
      )}
      {mode === "no" && r.cancel_ask && (
        <form action={replyAction} className="mt-2 space-y-2">
          <input type="hidden" name="id" value={r.id} />
          <input type="hidden" name="ok" value="0" />
          <input name="note" required autoFocus maxLength={200} className="input text-sm" placeholder="Kenapa tidak setuju? mis. Uangnya sudah masuk jam 10" aria-label="Alasan tidak setuju" />
          <SubmitButton className="btn-primary w-full py-2 text-sm" pendingText="Mengirim…">
            Kirim jawaban
          </SubmitButton>
        </form>
      )}
      <FormMessage state={reply} />

      {mode === "" && !r.cancel_ask && (canEdit || canCancel) && (
        <div className="mt-1 flex justify-end gap-4 text-xs font-semibold">
          {canEdit && (
            <button type="button" onClick={() => setMode("edit")} className={fix ? "rounded-full bg-brand px-4 py-1.5 text-white" : "py-1 text-brand"}>
              {fix ? "Perbaiki" : "Ubah"}
            </button>
          )}
          {canCancel && (
            <button type="button" onClick={() => setMode("cancel")} className="py-1 text-muted hover:text-danger">
              Batalkan
            </button>
          )}
        </div>
      )}
      {mode === "cancel" && <CancelMoneyForm id={r.id} askWho={boss && !own ? who : null} onClose={() => setMode("")} />}
      {mode === "edit" && choices && (
        <form action={action} className="mt-2 space-y-2">
          <input type="hidden" name="id" value={r.id} />
          <input type="hidden" name="ws" value={ws} />
          <MoneyRows {...choices} single first={{ dir: r.kind, amount: r.amount, note: r.note ?? "", category: r.category ?? "lain", to: r.route_id ? routeValue(r.route_id) : (r.pocket_id ?? "") }} />
          <div className="flex gap-2">
            <SubmitButton className="btn-primary flex-1 py-2 text-sm" pendingText="Mengirim…">
              Simpan & ajukan lagi
            </SubmitButton>
            <button type="button" onClick={() => setMode("")} className="btn-ghost bg-white py-2 text-sm">
              Tidak jadi
            </button>
          </div>
          <FormMessage state={state} />
        </form>
      )}
    </li>
  );
}
