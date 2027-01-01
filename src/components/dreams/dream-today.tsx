"use client";

import { useState } from "react";
import { CheckCircle2, Circle, Plus } from "lucide-react";
import { startStep } from "@/app/actions/dream-daily";
import { followupDaily, toggleDaily } from "@/app/actions/growth";
import type { FormState } from "@/app/actions/auth";
import { openQuickAdd } from "@/components/finance/quick-add";
import { FocusStart } from "@/components/pomodoro/focus-start";
import { PendingButton } from "@/components/pending-button";
import { SetAsideForm, chip, rp } from "./set-aside";
import { SubmitButton } from "@/components/submit-button";
import { useActionState } from "@/lib/action-state";
import { MOMENTS, MOMENT_KEYS, type Moment } from "@/lib/dream-daily";
import type { DreamDay } from "@/lib/dream-daily-server";

/**
 * Satu langkah kecil dan sedikit uang untuk satu mimpi: di bawah gambarnya (dream-hero.tsx) dan di kartu kecil Hari ini (dream-strip.tsx, `small`).
 * Tidak pernah menuntut: yang belum dijadwalkan hanya ajakan, jadi tidak menahan makanan Teman Tumbuh.
 */
export function DreamToday({ d, small }: { d: DreamDay; small?: boolean }) {
  return (
    <>
      <Step key={d.step?.id ?? `n${d.next.length}`} d={d} />
      {d.amounts.length > 0 && <Save key={d.savedToday} d={d} small={small} />}
    </>
  );
}

function Step({ d }: { d: DreamDay }) {
  const [state, action] = useActionState<FormState, FormData>(startStep, undefined);
  const [at, setAt] = useState(0);
  const [mode, setMode] = useState<"step" | "part" | "new">(d.next.length ? "step" : "new");
  const [text, setText] = useState("");
  const [moment, setMoment] = useState<Moment | "">(d.focus?.moment ?? "");
  const [open, setOpen] = useState(false);
  const s = d.step;
  if (s?.when === "today")
    return (
      <div className="mt-2 flex items-center gap-2">
      <form action={toggleDaily} data-cheer={s.done ? undefined : "rencana"} className="min-w-0 flex-1">
        <input type="hidden" name="id" value={s.id} />
        <input type="hidden" name="done" value={String(s.done)} />
        <PendingButton className="flex min-h-11 w-full items-center gap-2.5 text-left text-sm" aria-label={`${s.done ? "Tandai belum" : "Tandai selesai"}: ${s.title}`}>
          {s.done ? <CheckCircle2 className="h-6 w-6 shrink-0 text-success" /> : <Circle className="h-6 w-6 shrink-0 text-line" strokeWidth={2.2} />}
          <span className="min-w-0 flex-1">
            <span className={`block break-words ${s.done ? "text-muted line-through" : "text-ink"}`}>{s.title}</span>
            {!s.done && d.focus?.moment && <span className="block text-xs text-muted">{MOMENTS[d.focus.moment].emoji} {MOMENTS[d.focus.moment].label}</span>}
          </span>
        </PendingButton>
      </form>
      {!s.done && <FocusStart kind="plan" id={s.id} title={s.title} className="min-h-10 shrink-0 rounded-full border border-line bg-card px-3 text-xs font-bold text-brand">🍅 Fokus</FocusStart>}
      </div>
    );
  if (s?.when === "late")
    return (
      <form action={followupDaily} className="mt-2 flex items-center gap-3 text-sm">
        <input type="hidden" name="id" value={s.id} />
        <input type="hidden" name="to" value="today" />
        <span className="min-w-0 flex-1 break-words text-ink">
          <span className="block text-xs text-muted">Langkah kemarin belum sempat, tidak apa-apa</span>
          {s.title}
        </span>
        <PendingButton className="min-h-10 shrink-0 rounded-full bg-brand px-4 text-xs font-bold text-white">Lanjut hari ini</PendingButton>
      </form>
    );
  if (s) return <p className="mt-2 text-sm text-muted">Besok: {s.title}</p>;

  const next = d.next[at % Math.max(1, d.next.length)];
  // Satu ketukan untuk yang sudah ada langkahnya. Mengganti, mengecilkan, atau memilih waktunya ada di balik "Ubah".
  const quick = next?.title ?? d.ideas[0];
  if (!open && quick)
    return (
      <form action={action} className="mt-2">
        <input type="hidden" name="dream_id" value={d.dream.id} />
        <input type="hidden" name="moment" value={moment} />
        {next ? <input type="hidden" name="step_id" value={next.id} /> : <input type="hidden" name="title" value={quick} />}
        <div className="flex items-center gap-3">
          <span className="min-w-0 flex-1 text-sm">
            <span className="block text-xs text-muted">Langkah kecil hari ini · <button type="button" data-no-busy onClick={() => setOpen(true)} className="-my-2 py-2 font-semibold text-brand">Ubah</button></span>
            <b className="block break-words text-heading">{quick}</b>
          </span>
          <SubmitButton className="btn-primary shrink-0 px-4 py-2 text-sm" pendingText="…">Kerjakan</SubmitButton>
        </div>
        {state?.error && <p className="mt-1 text-xs text-danger" role="alert">{state.error}</p>}
      </form>
    );
  return (
    <form action={action} className="mt-2 space-y-2 text-sm">
      <input type="hidden" name="dream_id" value={d.dream.id} />
      <input type="hidden" name="moment" value={moment} />
      {mode !== "new" && next && <input type="hidden" name="step_id" value={next.id} />}
      <p className="text-xs text-muted">{mode === "new" ? "Satu langkah kecil, cukup 10 menit" : "Langkah kecil hari ini"}</p>
      {mode !== "new" && next && <p className="font-semibold break-words text-ink">{next.title}</p>}
      {mode === "part" && <input name="part" required autoFocus maxLength={160} className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Bagian kecilnya, cukup 10 menit" aria-label="Bagian kecil dari langkah ini" />}
      {mode === "new" && (
        <>
          <input name="title" required maxLength={160} className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Misal: tanya harganya ke 1 tempat" aria-label="Langkah kecil hari ini" />
          {d.ideas.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {d.ideas.slice(0, 3).map((x) => (
                <button key={x} type="button" data-no-busy onClick={() => setText(x)} className="min-h-9 rounded-full border border-line bg-card px-3 text-left text-xs text-ink">{x}</button>
              ))}
            </div>
          )}
        </>
      )}
      {/* Waktunya disimpan untuk mimpi utama saja, jadi hanya ditanyakan di sana. */}
      {d.main && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Kapan dikerjakan">
          <span className="text-xs text-muted">Kapan?</span>
          {MOMENT_KEYS.map((k) => (
            <button key={k} type="button" data-no-busy aria-pressed={moment === k} title={MOMENTS[k].label} onClick={() => setMoment(k)} className={chip(moment === k)}>{MOMENTS[k].short}</button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <SubmitButton className="btn-primary px-4 py-2 text-sm" pendingText="Menyimpan…"><Plus className="h-4 w-4" /> Kerjakan hari ini</SubmitButton>
        {mode === "step" && <button type="button" data-no-busy onClick={() => setMode("part")} className="min-h-10 text-xs font-semibold text-brand">Terlalu besar?</button>}
        {mode === "step" && d.next.length > 1 && <button type="button" data-no-busy onClick={() => setAt((n) => n + 1)} className="min-h-10 text-xs font-semibold text-muted">Langkah lain</button>}
        {mode === "part" && <button type="button" data-no-busy onClick={() => setMode("step")} className="min-h-10 text-xs font-semibold text-muted">Kembali</button>}
      </div>
      {state?.error && <p className="text-xs text-danger" role="alert">{state.error}</p>}
    </form>
  );
}

/** Sisihkan uang kecil hari ini. Uangnya tetap di kantong yang sama, hanya ditandai untuk mimpi. */
function Save({ d, small }: { d: DreamDay; small?: boolean }) {
  const [open, setOpen] = useState(false);
  const own = d.focus?.dream_id === d.dream.id ? d.focus.amount : null;
  const quick = own && d.amounts.includes(own) ? own : d.amounts.find((n) => n >= 10_000) ?? d.amounts[d.amounts.length - 1];
  if (d.savedToday > 0 && !open)
    return <button type="button" data-no-busy onClick={() => setOpen(true)} className="mt-1 min-h-9 text-xs font-semibold text-brand">🐷 Tambah lagi</button>;
  if (!open)
    return (
      <button type="button" data-no-busy onClick={() => setOpen(true)} className={`flex w-full items-center gap-2 rounded-xl bg-gold-soft/60 px-3 text-left text-sm ${small ? "mt-1.5 min-h-10" : "mt-2 min-h-11"}`}>
        <span aria-hidden>🐷</span>
        <span className="min-w-0 flex-1 text-heading">Sisihkan <b>{rp(quick)}</b> hari ini</span>
        <span className="shrink-0 text-xs font-bold text-brand">Sisihkan ›</span>
      </button>
    );
  return (
    <div className="mt-2 rounded-xl bg-gold-soft/60 p-3">
      {!d.pocket ? (
        <div className="text-sm">
          <p className="text-ink">Belum ada uang bebas di kantong pribadi. Catat uang masuk dulu, lalu sisihkan sedikit untuk mimpi.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" data-no-busy onClick={() => setOpen(false)} className="btn-ghost flex-1 py-2 text-sm">Nanti</button>
            <button type="button" data-no-busy onClick={() => openQuickAdd({ kind: "in", wallet: "personal" })} className="btn-primary flex-1 py-2 text-sm">Catat uang masuk</button>
          </div>
        </div>
      ) : (
      <SetAsideForm dream={d.dream.id} options={d.amounts.map((n) => ({ amount: n, hint: n === d.need ? "sesuai target" : undefined }))} first={quick} pocket={d.pocket} onLater={() => setOpen(false)} remember={d.ready && d.main} />
      )}
    </div>
  );
}
