"use client";

import { safe } from "@/lib/safe-action";
import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { requestParent, splitGoal } from "@/app/actions/team-induk";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

type Opt = { id: string; name: string };

/** Pemilik aktivitas anak: pilih aktivitas induk (yang ia ikuti) atau tempel kode/tautan undangan induk. */
export function ParentLinkForm({ ws, choices }: { ws: string; choices: Opt[] }) {
  const [state, action] = useActionState<FormState, FormData>(safe(requestParent), undefined);
  const [mode, setMode] = useState<"pilih" | "kode">(choices.length ? "pilih" : "kode");
  if (state?.message) return <p className="rounded-xl bg-success/10 px-3.5 py-2.5 text-sm text-success">{state.message}</p>;
  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="ws" value={ws} />
      {choices.length > 0 && (
        <div className="flex gap-1 rounded-xl bg-paper p-1 text-xs font-semibold">
          {(["pilih", "kode"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={`flex-1 rounded-lg px-2 py-1.5 ${mode === m ? "bg-white text-heading shadow-soft" : "text-muted"}`}>
              {m === "pilih" ? "Pilih dari aktivitas saya" : "Pakai kode undangan"}
            </button>
          ))}
        </div>
      )}
      {mode === "pilih" ? (
        <select name="parent" className="input" defaultValue="" required>
          <option value="" disabled>
            Pilih aktivitas induk…
          </option>
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      ) : (
        <>
          <input name="code" className="input" placeholder="Tempel tautan undangan atau kode aktivitas induk" maxLength={300} required />
          <p className="text-[11px] text-muted">Minta tautan undangan ke pimpinan (ada di tab Anggota aktivitas induk). Anda tidak ikut menjadi anggota di sana.</p>
        </>
      )}
      <SubmitButton className="btn-primary w-full">Kirim permintaan</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

/** Pimpinan: bagi satu target induk ke satu tim di bawah. */
export function GoalSplitForm({ ws, goals, teams }: { ws: string; goals: (Opt & { unit: string | null; numeric: boolean })[]; teams: Opt[] }) {
  const [state, action] = useActionState<FormState, FormData>(safe(splitGoal), undefined);
  const [goal, setGoal] = useState(goals[0]?.id ?? "");
  const [open, setOpen] = useState(false);
  const g = goals.find((x) => x.id === goal);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="w-full rounded-xl border border-dashed border-line px-3 py-2.5 text-sm font-semibold text-brand hover:border-gold">
        🎯 Bagi target ke tim
      </button>
    );
  return (
    <form action={action} className="space-y-2 rounded-2xl bg-paper p-3.5" key={state?.message ?? "f"}>
      <input type="hidden" name="ws" value={ws} />
      <label className="block text-xs font-semibold text-muted">
        Target induk
        <select name="goal" className="input mt-1" value={goal} onChange={(e) => setGoal(e.target.value)}>
          {goals.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs font-semibold text-muted">
        Untuk tim
        <select name="child" className="input mt-1" required defaultValue="">
          <option value="" disabled>
            Pilih tim…
          </option>
          {teams.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      {g?.numeric && <input name="target" inputMode="decimal" className="input" placeholder={`Bagian tim ini${g.unit ? ` (${g.unit})` : ""}, mis. 30000000`} required />}
      <input name="title" className="input text-sm" placeholder="Nama target di tim (opsional, bawaan sama dengan induk)" maxLength={120} />
      <SubmitButton className="btn-primary w-full">Bagikan ke tim</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
