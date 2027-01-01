"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveHours } from "@/app/actions/day-guide";
import { toast } from "@/components/toast";
import { PARTS, PART_KEYS, START_MIN } from "@/lib/day-guide";

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const mins = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));

/** Jam tiap bagian hari. Gratis melihat jam bawaannya, Plus mengubahnya. */
export function Hours({ starts, full }: { starts: number[]; full: boolean }) {
  const [v, setV] = useState(starts.map(hhmm));
  const [busy, go] = useTransition();
  const router = useRouter();
  const save = (next: number[] | null) =>
    go(async () => {
      const r = await saveHours(next).catch(() => ({ error: "Tidak ada sambungan. Coba lagi." }));
      if ("error" in r && r.error) return toast(r.error, "error");
      if (!next) setV(START_MIN.map(hhmm));
      toast("Jam tersimpan ✓");
      router.refresh();
    });
  return (
    <details className="group card px-4">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-2 text-sm [&::-webkit-details-marker]:hidden">
        <b className="text-heading">Atur jam sesuai hari saya</b>
        <span className="text-xs font-bold text-brand">{full ? "Ubah ›" : "🔒 Plus"}</span>
      </summary>
      <div className="border-t border-line py-3">
        {PART_KEYS.map((k, i) => (
          <label key={k} className="flex min-h-12 items-center justify-between gap-3 text-sm text-ink">
            <span>{PARTS[k].emoji} {PARTS[k].label} mulai jam</span>
            <input type="time" value={v[i]} disabled={!full || busy} onChange={(e) => setV((s) => s.map((x, n) => (n === i ? e.target.value : x)))} className="input w-32 disabled:opacity-60" />
          </label>
        ))}
        {full ? (
          <div className="mt-3 flex gap-2">
            <button type="button" data-no-busy disabled={busy} onClick={() => save(null)} className="btn-ghost flex-1">Jam bawaan</button>
            <button type="button" data-no-busy disabled={busy || v.some((x) => !x)} onClick={() => save(v.map(mins))} className="btn-primary flex-1">Simpan</button>
          </div>
        ) : (
          <Link href="/fitur-plus" className="mt-3 block rounded-xl border border-dashed border-gold/60 px-3 py-3 text-center text-sm font-semibold text-brand">Kerja shift atau mulai siang? Atur jamnya sendiri dengan Plus ›</Link>
        )}
      </div>
    </details>
  );
}
