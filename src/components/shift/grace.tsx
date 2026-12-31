"use client";

import { useState, useTransition } from "react";
import { savePosSettings } from "@/app/actions/pos";
import { Info } from "@/components/info";
import { toast } from "@/components/toast";
import { GRACE_DEFAULT } from "@/lib/shift";

const OPTIONS = [0, 5, 10, 15, 20, 30, 45, 60];

/** Pemilik: tenggang waktu sebelum mulai shift dihitung terlambat. */
export function GraceSetting({ value }: { value: number }) {
  const [v, setV] = useState(value);
  const [busy, start] = useTransition();
  const list = OPTIONS.includes(v) ? OPTIONS : [...OPTIONS, v].sort((a, b) => a - b);
  const save = (n: number) => {
    const old = v;
    setV(n);
    start(async () => {
      const r = await savePosSettings({ shift_grace: n });
      if (r.error) setV(old);
      toast(r.error ?? "Tenggang waktu tersimpan ✓", r.error ? "error" : "ok");
    });
  };
  return (
    <section className="card mt-5 flex items-center justify-between gap-3 p-5" id="tenggang">
      <h2 className="font-bold text-heading">Tenggang waktu<Info>Mulai shift di dalam tenggang ini tetap dihitung tepat waktu. Petugas diingatkan di HP 30 menit dan 5 menit sebelum shift, lalu sekali lagi setelah jam mulai.</Info></h2>
      <select value={v} disabled={busy} onChange={(e) => save(Number(e.target.value))} className="input h-11 w-auto text-sm" aria-label="Tenggang waktu mulai shift">
        {list.map((n) => <option key={n} value={n}>{n === 0 ? "Tanpa tenggang" : `${n} menit${n === GRACE_DEFAULT ? " (disarankan)" : ""}`}</option>)}
      </select>
    </section>
  );
}
