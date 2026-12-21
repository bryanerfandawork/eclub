"use client";

import { useActionState } from "@/lib/action-state";
import { CheckCircle2, ClipboardList } from "lucide-react";
import { finishProduction, productionToTaskForm } from "@/app/actions/bisnis-terhubung";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { qtyText } from "@/lib/biz-connect";

/** Konfirmasi jumlah yang jadi → stok bertambah otomatis. Dipakai di Bisnisku, Aktivitas, dan halaman tugas. */
export function FinishProductionForm({ id, plan, unit, wsId, taskId, compact }: { id: string; plan: number; unit: string | null; wsId?: string | null; taskId?: string | null; compact?: boolean }) {
  const [state, action] = useActionState(finishProduction, undefined);
  if (state?.message) return <p className="flex items-center gap-1.5 rounded-xl bg-success/10 px-3 py-2 text-sm font-semibold text-success"><CheckCircle2 className="h-4 w-4" /> {state.message}</p>;
  return (
    <form action={action} className={`grid gap-2 ${compact ? "" : "rounded-xl bg-paper p-3"} sm:grid-cols-[8rem_1fr_auto] sm:items-end`}>
      <input type="hidden" name="id" value={id} />
      {wsId && <input type="hidden" name="workspace_id" value={wsId} />}
      {taskId && <input type="hidden" name="task_id" value={taskId} />}
      <div>
        <label className="label text-xs" htmlFor={`q-${id}`}>Jumlah jadi ({unit ?? "pcs"})</label>
        <input id={`q-${id}`} name="qty" inputMode="decimal" required defaultValue={String(plan)} className="input bg-white" />
      </div>
      <div>
        <label className="label text-xs" htmlFor={`n-${id}`}>Catatan (opsional)</label>
        <input id={`n-${id}`} name="note" maxLength={200} placeholder={`Target ${qtyText(plan)}. Mis. 2 gosong`} className="input bg-white" />
      </div>
      <SubmitButton className="btn-primary">Konfirmasi selesai</SubmitButton>
      <div className="sm:col-span-3"><FormMessage state={state} /></div>
    </form>
  );
}

type Person = { user_id: string; name: string };

/** Usulan produksi → tugas di Aktivitas produksi (pilih penanggung jawab & tenggat). */
export function ToTaskForm({ id, plan, acts, people }: { id: string; plan: number; acts: { id: string; name: string }[]; people?: Person[] }) {
  const [state, action] = useActionState(productionToTaskForm, undefined);
  if (!acts.length) return null;
  if (state?.message) return <p className="text-sm font-semibold text-success">{state.message}</p>;
  return (
    <form action={action} className="grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-4 sm:items-end">
      <input type="hidden" name="id" value={id} />
      {acts.length === 1 ? (
        <input type="hidden" name="workspace_id" value={acts[0].id} />
      ) : (
        <div>
          <label className="label text-xs">Aktivitas</label>
          <select name="workspace_id" className="input bg-white">{acts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        </div>
      )}
      <div>
        <label className="label text-xs" htmlFor={`tq-${id}`}>Jumlah dibuat</label>
        <input id={`tq-${id}`} name="qty" inputMode="decimal" defaultValue={String(plan)} className="input bg-white" />
      </div>
      {people && people.length > 0 && (
        <div>
          <label className="label text-xs">Dikerjakan oleh</label>
          <select name="assignee" className="input bg-white" defaultValue=""><option value="">Belum ditentukan</option>{people.map((p) => <option key={p.user_id} value={p.user_id}>{p.name}</option>)}</select>
        </div>
      )}
      <div>
        <label className="label text-xs" htmlFor={`td-${id}`}>Tenggat</label>
        <input id={`td-${id}`} name="due" type="date" className="input bg-white" />
      </div>
      <SubmitButton className="btn-primary"><ClipboardList className="h-4 w-4" /> Jadikan tugas</SubmitButton>
      <div className="sm:col-span-4"><FormMessage state={state} /></div>
    </form>
  );
}
