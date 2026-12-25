"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { endShift, settleShift } from "@/app/actions/shift";

/** Tombol pemilik: menutup shift yang lupa ditutup, dan mencatat selisih uang laci ke Keuangan. */
export function OwnerShiftActions({ id, running, drawer, diff, settled }: { id: string; running: boolean; drawer: boolean; diff: number | null; settled: boolean }) {
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const run = (f: () => Promise<{ error?: string }>, ok: string) => start(async () => { setErr(""); const r = await f(); if (r.error) return setErr(r.error); toast(ok); router.refresh(); });
  return (
    <div className="mt-4 space-y-2">
      {running && <button type="button" disabled={busy} onClick={async () => { if (await askConfirm(`Tutup shift ini sekarang?${drawer ? " Uang lacinya akan tercatat belum dihitung." : ""}`, "Tutup shift")) run(() => endShift(id, null, ""), "Shift ditutup"); }} className="btn-ghost w-full">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Tutup shift ini</button>}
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
