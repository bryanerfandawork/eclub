"use client";

import Link from "next/link";
import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { safe } from "@/lib/safe-action";
import { laporTerkirim } from "@/lib/shift-bridge";
import { reportPoints } from "@/app/actions/unfinished";
import type { FormState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { cheerToast, toast } from "@/components/toast";
import { tanggalPendek } from "@/lib/format";
import { CARRY_ALERT, POINT, type PointChoice, type PointRow } from "@/lib/unfinished";

export type PendingPoint = { id: string; title: string; /** Nama yang di-CC. */ who?: string | null; /** Wajib bukti dan belum diisi, mis. "foto". */ proof?: string | null; /** Sudah ditunda berapa kali. */ count?: number };
export type PointsSetup = {
  /** Alamat kartu, untuk membuka isian bukti. */
  href: string;
  items: PendingPoint[];
  people: { id: string; name: string }[];
  today: string;
  tomorrow: string;
  /** Tugas rutin: poin yang dilanjutkan masuk ke jadwal ini. null = tugas biasa (pilih tanggal). */
  next: string | null;
  solo: boolean;
};

const CHOICES: PointChoice[] = ["later", "not_done", "blocked", "handed", "done"];
const needsWhy = (c?: PointChoice) => c === "not_done" || c === "blocked";

/**
 * Status tiap poin yang belum dicentang (SQL 125). Hasilnya ditulis ke kolom tersembunyi "points",
 * jadi bisa dipakai di dalam isian Pekerjaan Selesai maupun isian lapor.
 */
export function PointsFields({ href, items, people, today, tomorrow, next, solo }: PointsSetup) {
  const [rows, setRows] = useState<Record<string, Partial<PointRow>>>({});
  const [why, setWhy] = useState("");
  const set = (id: string, v: Partial<PointRow>) => setRows((r) => ({ ...r, [id]: { ...r[id], ...v } }));
  const all = (c: PointChoice) => setRows((r) => Object.fromEntries(items.map((i) => [i.id, i.proof && c === "done" ? (r[i.id] ?? {}) : { ...r[i.id], do: c }])));
  const nextLabel = next === null ? "besok" : next === tomorrow ? "jadwal besok" : `jadwal ${tanggalPendek(next)}`;
  const whyCount = items.filter((i) => needsWhy(rows[i.id]?.do)).length;
  const out = items.flatMap((i) => {
    const r = rows[i.id];
    return r?.do ? [{ id: i.id, do: r.do, note: r.note?.trim() || (needsWhy(r.do) ? why.trim() : ""), date: r.do === "later" ? (next === null ? r.date || tomorrow : "") : r.do === "handed" ? r.date || today : "", to: r.do === "handed" ? r.to : "" }] : [];
  });
  const filled = out.length;
  const options = CHOICES.filter((c) => c !== "handed" || (!solo && people.length > 0));
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-heading">
        ☐ {items.length} poin belum dicentang. Bagaimana kelanjutannya?
      </legend>
      <input type="hidden" name="points" value={JSON.stringify(out)} />
      {items.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted">Semua sekaligus:</span>
          {(
            [
              ["later", `⏭️ Lanjut ${nextLabel}`],
              ["not_done", "🚫 Tidak dikerjakan"],
              ["done", "✅ Sudah semua"],
            ] as [PointChoice, string][]
          ).map(([c, t]) => (
            <button key={c} type="button" onClick={() => all(c)} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-heading ring-1 ring-line hover:ring-gold">
              {t}
            </button>
          ))}
        </div>
      )}
      <ul className="space-y-2">
        {items.map((i) => {
          const r = rows[i.id] ?? {};
          return (
            <li key={i.id} className={`rounded-xl border bg-white p-3 ${r.do ? "border-line" : "border-gold"}`}>
              <p className="text-sm font-medium text-ink">
                {i.title}
                {i.who && <span className="ml-1.5 text-xs font-normal text-muted">👤 {i.who}</span>}
                {(i.count ?? 0) > 0 && <span className={`ml-1.5 text-xs font-semibold ${(i.count ?? 0) + 1 >= CARRY_ALERT ? "text-danger" : "text-muted"}`}>sudah {i.count}x ditunda</span>}
              </p>
              <select value={r.do ?? ""} onChange={(e) => set(i.id, { do: e.target.value as PointChoice })} required className="input mt-1.5 text-sm" aria-label={`Status ${i.title}`}>
                <option value="" disabled>
                  Pilih status…
                </option>
                {options.map((c) => (
                  <option key={c} value={c} disabled={c === "done" && !!i.proof}>
                    {POINT[c].icon} {c === "later" ? `Belum selesai, lanjut ${nextLabel}` : c === "done" && i.proof ? `Sudah dikerjakan (isi bukti ${i.proof} dulu)` : POINT[c].label}
                  </option>
                ))}
              </select>
              {i.proof && !r.do && (
                <Link href={`${href}?bukti=${i.id}#poin-${i.id}`} className="mt-1.5 inline-block text-xs font-semibold text-brand">
                  Sudah dikerjakan? Isi bukti {i.proof} dulu ›
                </Link>
              )}
              {r.do === "later" && next === null && (
                <label className="mt-1.5 flex items-center gap-2 text-xs text-muted">
                  Dilanjut
                  <input type="date" min={tomorrow} value={r.date || tomorrow} onChange={(e) => set(i.id, { date: e.target.value })} required className="h-9 rounded-lg border border-line bg-white px-2 text-sm text-ink" />
                </label>
              )}
              {r.do === "handed" && (
                <div className="mt-1.5 flex gap-2">
                  <select value={r.to ?? ""} onChange={(e) => set(i.id, { to: e.target.value })} required className="input min-w-0 flex-1 text-sm" aria-label="Titip ke siapa">
                    <option value="" disabled>
                      Ke siapa?
                    </option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <input type="date" min={today} value={r.date || today} onChange={(e) => set(i.id, { date: e.target.value })} required className="h-11 rounded-lg border border-line bg-white px-2 text-sm" aria-label="Dikerjakan tanggal" />
                </div>
              )}
              {needsWhy(r.do) && (
                <input
                  value={r.note ?? ""}
                  onChange={(e) => set(i.id, { note: e.target.value })}
                  maxLength={300}
                  required={!solo && why.trim().length < 3}
                  minLength={solo ? undefined : 3}
                  className="input mt-1.5 text-sm"
                  placeholder={why.trim() ? `Sama: ${why.trim()}` : `${r.do === "blocked" ? "Apa kendalanya? Mis. alat rusak" : "Kenapa? Mis. toko tutup"}${solo ? " (opsional)" : ""}`}
                  aria-label={`Alasan ${i.title}`}
                />
              )}
            </li>
          );
        })}
      </ul>
      {whyCount > 1 && <input value={why} onChange={(e) => setWhy(e.target.value)} maxLength={300} className="input text-sm" placeholder="Alasannya sama semua? Tulis sekali di sini." aria-label="Alasan yang sama untuk semua" />}
      {filled < items.length && <p className="text-xs text-muted">Terisi {filled} dari {items.length} poin.</p>}
    </fieldset>
  );
}

const send = async (s: FormState, f: FormData) => {
  const r = await safe(reportPoints)(s, f);
  if (r?.message) {
    toast(r.message);
    cheerToast("laporan");
    laporTerkirim();
  }
  return r;
};

/** Waktu kerja habis: beri status tiap poin, kartunya tetap jalan. */
export function PointsReport({ task, ...setup }: PointsSetup & { task: string }) {
  const [state, action] = useActionState<FormState, FormData>(send, undefined);
  if (state?.message) return <p className="rounded-xl bg-success/10 px-3.5 py-2.5 text-sm font-semibold text-success">{state.message}</p>;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="task" value={task} />
      <PointsFields {...setup} />
      <SubmitButton className="btn-primary w-full sm:w-auto" pendingText="Menyimpan…">
        Simpan status
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
