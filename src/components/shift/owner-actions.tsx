"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "@/components/toast";
import { endShift, settleShift } from "@/app/actions/shift";
import { overdue } from "@/lib/shift";
import { EndTime, type EndAt } from "./end-time";

/** Tombol pemilik: menutup shift yang lupa ditutup, dan mencatat selisih uang laci ke Keuangan. */
export function OwnerShiftActions({ id, started, planEnd, tz, running, drawer, diff, settled }: { id: string; started: string; planEnd: string | null; tz: string; running: boolean; drawer: boolean; diff: number | null; settled: boolean }) {
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const late = overdue({ ended_at: null, plan_end: planEnd, started_at: started }, 10);
  const [endAt, setEndAt] = useState<EndAt>(late ? undefined : null);
  const run = (f: () => Promise<{ error?: string }>, ok: string) => start(async () => { setErr(""); const r = await f(); if (r.error) return setErr(r.error); toast(ok); router.refresh(); });
  return (
    <div className="mt-4 space-y-2">
      {running && !open && <button type="button" onClick={() => setOpen(true)} className="btn-ghost w-full">Tutup shift ini</button>}
      {running && open && (
        <div className="space-y-2 rounded-2xl bg-paper p-3">
          <EndTime started={started} planEnd={planEnd} tz={tz} late={late} value={endAt} onChange={setEndAt} />
          <p className="text-xs text-muted">Petugasnya dikabari jam kerja yang tercatat.{drawer ? " Uang lacinya tercatat belum dihitung." : ""}</p>
          <div className="flex gap-2">
            <button type="button" disabled={busy || endAt === undefined} onClick={() => run(() => endShift(id, null, "", endAt), "Shift ditutup")} className="btn-primary flex-1 disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Tutup shift</button>
            <button type="button" disabled={busy} onClick={() => setOpen(false)} className="btn-ghost">Batal</button>
          </div>
        </div>
      )}
      {!!diff && !settled && (
        <>
          <button type="button" disabled={busy} onClick={() => run(() => settleShift(id), "Selisih tercatat di Keuangan ✓")} className="btn-primary w-full">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Catat selisih ke Keuangan</button>
          <p className="text-xs text-muted">Supaya saldo kantong Tunai sama dengan uang aslinya.</p>
        </>
      )}
      {settled && <p className="text-xs font-semibold text-success">✓ Selisih sudah dicatat di Keuangan</p>}
      {err && <p className="text-sm font-semibold text-danger">{err}</p>}
    </div>
  );
}
