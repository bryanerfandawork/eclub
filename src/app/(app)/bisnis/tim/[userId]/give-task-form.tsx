"use client";

import { useActionState } from "@/lib/action-state";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { giveBizTask } from "@/app/actions/bisnis-tim";

/** Beri tugas dari Bisnisku > Tim. Hasilnya tugas Aktivitas biasa untuk orang ini. */
export function GiveTaskForm({ user, acts, today }: { user: string; acts: { id: string; name: string }[]; today: string }) {
  const [state, action] = useActionState(giveBizTask, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="assignee" value={user} />
      {acts.length > 1 ? (
        <div>
          <label className="label text-xs" htmlFor="bt-ws">Masuk ke aktivitas</label>
          <select id="bt-ws" name="ws" className="input" defaultValue={acts[0].id}>
            {acts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
      ) : (
        <input type="hidden" name="ws" value={acts[0]?.id ?? ""} />
      )}
      <div>
        <label className="label text-xs" htmlFor="bt-title">Tugasnya</label>
        <input id="bt-title" name="title" required maxLength={160} placeholder="mis. Posting 3 konten produk baru" className="input" />
      </div>
      <div>
        <label className="label text-xs" htmlFor="bt-desc">Catatan (opsional)</label>
        <textarea id="bt-desc" name="description" rows={2} maxLength={2000} className="input" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label text-xs" htmlFor="bt-plan">Mulai</label>
          <input id="bt-plan" type="date" name="plan_date" defaultValue={today} className="input" />
        </div>
        <div>
          <label className="label text-xs" htmlFor="bt-due">Deadline</label>
          <input id="bt-due" type="date" name="due_date" required defaultValue={today} className="input" />
        </div>
      </div>
      <FormMessage state={state} />
      <SubmitButton>Beri tugas</SubmitButton>
    </form>
  );
}
