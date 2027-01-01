"use client";

import { useState } from "react";
import { clockAt, durText, lastClock } from "@/lib/shift";

/** Isi pilihan jam selesai. undefined = belum dipilih, null = sekarang, string = jam lain. */
export type EndAt = string | null | undefined;

/**
 * "Selesai jam berapa?" saat menutup shift. Dipakai petugas dan pemilik.
 * late = jadwalnya sudah lewat, jadi wajib dipilih. Kalau belum lewat, cukup tautan kecil.
 */
export function EndTime({ started, planEnd, tz, late, value, onChange }: { started: string; planEnd: string | null; tz: string; late: boolean; value: EndAt; onChange: (v: EndAt) => void }) {
  const [mode, setMode] = useState<"now" | "plan" | "other" | null>(null);
  const [open, setOpen] = useState(late);
  const plan = planEnd && Date.parse(planEnd) < Date.now() && Date.parse(planEnd) > Date.parse(started) ? planEnd : null;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-brand">Sudah pulang dari tadi? Ubah jam selesai</button>;
  const pick = (m: "now" | "plan" | "other", v: EndAt) => { setMode(m); onChange(v); };
  const cur = mode ?? (late ? null : "now");
  const opts = [["now", "Sekarang", clockAt(new Date().toISOString(), tz)], ...(plan ? [["plan", "Sesuai jadwal", clockAt(plan, tz)]] : []), ["other", "Jam lain", "Pilih"]] as ["now" | "plan" | "other", string, string][];
  return (
    <div className="space-y-2">
      <p className="label">Selesai kerja jam berapa?</p>
      <div className={`grid gap-2 ${plan ? "grid-cols-3" : "grid-cols-2"}`} role="group" aria-label="Jam selesai">
        {opts.map(([k, label, sub]) => (
          <button key={k} type="button" aria-pressed={cur === k} onClick={() => pick(k, k === "now" ? null : k === "plan" ? plan! : undefined)} className={`rounded-xl border px-2 py-2 text-xs font-semibold ${cur === k ? "border-brand bg-brand text-white" : "border-line bg-white text-heading"}`}>
            {label}<span className={`block text-[11px] font-normal ${cur === k ? "text-white/85" : "text-muted"}`}>{sub}</span>
          </button>
        ))}
      </div>
      {cur === "other" && <input type="time" aria-label="Jam selesai" autoFocus onChange={(e) => onChange(e.target.value ? lastClock(e.target.value, tz) : undefined)} className="input" />}
      {value && (Date.parse(value) > Date.parse(started)
        ? <p className="text-xs text-muted">Jam kerja tercatat {clockAt(started, tz)}–{clockAt(value, tz)}, <b className="text-heading">{durText(started, value)}</b>.</p>
        : <p className="text-xs font-semibold text-danger">Jam selesai harus sesudah jam mulai ({clockAt(started, tz)}).</p>)}
    </div>
  );
}
