"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { safe } from "@/lib/safe-action";
import { laporTerkirim } from "@/lib/shift-bridge";
import { decideUnfinished, reportUnfinished } from "@/app/actions/unfinished";
import type { FormState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { toast } from "@/components/toast";
import { UNFINISHED, UNFINISHED_KINDS, type UnfinishedKind } from "@/lib/unfinished";

/** Kartunya langsung hilang dari daftar setelah terkirim, jadi kabar berhasilnya lewat pesan singkat. */
const told = (run: (s: FormState, f: FormData) => Promise<FormState>) => async (s: FormState, f: FormData) => {
  const r = await run(s, f);
  if (r?.message) toast(r.message);
  return r;
};
const report = told(safe(reportUnfinished));
const sendReport: typeof report = async (s, f) => {
  const r = await report(s, f);
  if (r?.message) laporTerkirim();
  return r;
};
const sendDecision = told(safe(decideUnfinished));

/**
 * Isian "Belum selesai" (SQL 124): pilih satu keterangan, tulis alasan, kirim.
 * Tugas rutin tidak punya "tanggal lain", dan "besok" hanya bila masih dalam tenggat.
 */
export function UnfinishedForm({ task, tomorrow, routine = false, canTomorrow = true }: { task: string; tomorrow: string; routine?: boolean; canTomorrow?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(sendReport, undefined);
  const [kind, setKind] = useState<UnfinishedKind | null>(null);
  if (state?.message) return <p className="rounded-xl bg-success/10 px-3.5 py-2.5 text-sm font-semibold text-success">{state.message}</p>;
  const kinds = UNFINISHED_KINDS.filter((k) => (k === "date" ? !routine : k === "tomorrow" ? canTomorrow : true));
  const k = kind ? UNFINISHED[kind] : null;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="task" value={task} />
      <fieldset>
        <legend className="sr-only">Keterangan</legend>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {kinds.map((x) => (
            <label key={x} className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 ${kind === x ? "border-brand bg-brand/5" : "border-line bg-white hover:border-gold"}`}>
              <input type="radio" name="kind" value={x} checked={kind === x} onChange={() => setKind(x)} className="mt-1 accent-brand" />
              <span className="min-w-0 text-sm">
                <b className="block text-heading">
                  {UNFINISHED[x].icon} {routine && x === "tomorrow" ? "Dilengkapi besok" : UNFINISHED[x].label}
                </b>
                <span className="block text-xs text-muted">{routine && x === "tomorrow" ? "Tercatat selesai terlambat." : UNFINISHED[x].hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {k && (
        <>
          {kind === "date" && (
            <label className="block text-xs font-semibold text-heading">
              Dilanjut tanggal
              <input type="date" name="date" min={tomorrow} defaultValue={tomorrow} required className="input mt-1 text-sm" />
            </label>
          )}
          <textarea key={kind} name="note" rows={2} maxLength={500} required={k.must} minLength={k.must ? 3 : undefined} className="input text-sm" placeholder={k.ask} aria-label={k.must ? "Alasan" : "Catatan"} />
          <SubmitButton className="btn-primary w-full sm:w-auto" pendingText="Mengirim…">
            Kirim laporan
          </SubmitButton>
        </>
      )}
      <FormMessage state={state} />
    </form>
  );
}

/** Atasan: putuskan kelanjutan laporan. Catatan boleh kosong. */
export function UnfinishedDecide({ id, routine, points = false }: { id: string; routine: boolean; /** Laporan per poin (SQL 125). */ points?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(sendDecision, undefined);
  const [act, setAct] = useState<"ok" | "tomorrow" | "cancel">("ok");
  if (state?.message) return <p className="rounded-xl bg-success/10 px-3.5 py-2.5 text-sm font-semibold text-success">{state.message}</p>;
  const opts = (points ? [["ok", "👍 Oke, diterima"], ["tomorrow", routine ? "⏭️ Masukkan jadwal berikutnya" : "⏭️ Kerjakan besok"]] : [
    ["ok", "👍 Oke, sudah dibaca"],
    ...(routine ? [] : [["tomorrow", "⏭️ Kerjakan besok"]]),
    ["cancel", routine ? "Lewati jadwal ini" : "Batalkan tugas"],
  ]) as ["ok" | "tomorrow" | "cancel", string][];
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="do" value={act} />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Keputusan">
        {opts.map(([v, t]) => (
          <button key={v} type="button" aria-pressed={act === v} onClick={() => setAct(v)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${act === v ? "bg-brand text-white ring-brand" : "bg-white text-heading ring-line hover:ring-gold"}`}>
            {t}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input name="note" maxLength={500} className="input min-w-0 flex-1 text-sm" placeholder="Balasan (opsional)" aria-label="Balasan" />
        <SubmitButton className="btn-primary px-4 py-2 text-sm" pendingText="Menyimpan…">
          Kirim
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
