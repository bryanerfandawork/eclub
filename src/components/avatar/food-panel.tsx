"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle, Plus } from "lucide-react";
import { addDaily } from "@/app/actions/growth";
import { addHabit } from "@/app/actions/habits";
import { useActionState } from "@/lib/action-state";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FoodKey } from "@/lib/avatar";
import { pctOf, type FoodPlan, type PlanItem } from "@/lib/feed-plan";

const EMPTY: Record<FoodKey, string> = {
  rencana: "Belum ada tugas untuk hari ini. Tulis satu dulu, lalu selesaikan.",
  kebiasaan: "Belum ada kebiasaan. Tulis satu yang ingin kamu lakukan setiap hari.",
  syukur: "",
  uang: "",
};
const MORE: Record<FoodKey, { href: string; label: string }[]> = {
  rencana: [{ href: "/today#rencana", label: "Buka Hari ini" }, { href: "/tim", label: "Buka Aktivitas" }],
  kebiasaan: [{ href: "/tantangan", label: "Mulai tantangan" }, { href: "/amalan", label: "Ikhtiar Langit" }],
  syukur: [],
  uang: [],
};

/** Tambah langsung dari Taman. Batas paket diperiksa di server, sama dengan form aslinya. */
function QuickForm({ kind }: { kind: "rencana" | "kebiasaan" }) {
  const [state, action] = useActionState(kind === "rencana" ? addDaily : addHabit, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.message) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="mt-2">
      <div className="flex gap-2">
        <input name={kind === "rencana" ? "title" : "name"} className="input min-w-0 flex-1" placeholder={kind === "rencana" ? "Tugas hari ini…" : "Misalnya: Jalan pagi"} aria-label={kind === "rencana" ? "Tugas baru" : "Kebiasaan baru"} maxLength={kind === "rencana" ? 160 : 60} required />
        <SubmitButton className="btn-primary shrink-0 px-3" pendingText="">
          <Plus className="h-5 w-5" />
          <span className="sr-only">Tambah</span>
        </SubmitButton>
      </div>
      {state?.error && <FormMessage state={state} />}
    </form>
  );
}

function Row({ i }: { i: PlanItem }) {
  return (
    <li>
      <Link href={i.href} className="flex min-h-11 items-center gap-2.5 py-2">
        {i.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-label="Selesai" /> : <Circle className="h-5 w-5 shrink-0 text-muted" aria-label="Belum" />}
        <span className="min-w-0 flex-1">
          <span className={`block text-sm break-words ${i.done ? "text-muted line-through" : "font-semibold text-ink"}`}>{i.title}</span>
          {i.note && <span className="block truncate text-xs text-muted">{i.note}</span>}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
      </Link>
    </li>
  );
}

/** Isi satu makanan: yang sudah dan yang belum, dengan batang kemajuan. Ketuk satu baris = langsung ke tempat mengerjakannya (Ridha, 1 Jan 2027). */
export function FoodPanel({ id, kind, label, plan, eaten, busy, name, onEat }: { id: string; kind: FoodKey; label: string; plan: FoodPlan; eaten: boolean; busy: boolean; name: string; onEat: () => void }) {
  const left = plan.total - plan.done;
  const SHOWN = 6;
  return (
    <div id={id} className="reveal-in mt-2 rounded-2xl bg-white p-3.5 text-ink shadow-soft">
      <p className="flex items-center justify-between text-sm font-bold text-heading">
        <span>{label}</span>
        {plan.total > 0 && <span className="text-xs font-semibold text-muted">{plan.done}/{plan.total} selesai</span>}
      </p>
      {plan.total > 0 && (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper" role="progressbar" aria-valuenow={pctOf(plan)} aria-valuemin={0} aria-valuemax={100} aria-label={`Kemajuan ${label}`}>
          <div className={`h-full rounded-full ${left ? "bg-gold" : "bg-success"}`} style={{ width: `${pctOf(plan)}%` }} />
        </div>
      )}
      <p className="mt-2 text-xs text-muted">
        {eaten
          ? "Sudah disuapkan hari ini."
          : plan.ready
            ? `Semua selesai. Makanannya siap untuk ${name}.`
            : !plan.total
              ? EMPTY[kind]
              : left
                ? `Selesaikan ${left} lagi, baru bisa menyuapi.`
                : "Kerjakan satu hal lagi hari ini, baru bisa menyuapi."}
      </p>
      {plan.ready && !eaten && (
        <button type="button" data-no-busy disabled={busy} onClick={onEat} className="btn-primary mt-2 w-full py-3 disabled:opacity-60">
          {busy ? "Nyam..." : `Suapi ${label}`}
        </button>
      )}
      {plan.items.length > 0 && <ul className="mt-1 divide-y divide-line">{plan.items.slice(0, SHOWN).map((i) => <Row key={i.id} i={i} />)}</ul>}
      {plan.items.length > SHOWN && (
        <details className="border-t border-line">
          <summary className="cursor-pointer py-2.5 text-center text-xs font-semibold text-brand">Lihat {plan.items.length - SHOWN} lagi</summary>
          <ul className="divide-y divide-line">{plan.items.slice(SHOWN).map((i) => <Row key={i.id} i={i} />)}</ul>
        </details>
      )}
      {(kind === "rencana" || kind === "kebiasaan") && !eaten && <QuickForm kind={kind} />}
      {plan.late.length > 0 && (
        <details className="mt-2 rounded-xl bg-paper px-3 py-1" open={!plan.total}>
          <summary className="cursor-pointer py-1.5 text-xs font-semibold text-muted">Terlambat dari hari lain. Tidak wajib hari ini.</summary>
          <ul className="divide-y divide-line">{plan.late.map((i) => <Row key={i.id} i={i} />)}</ul>
        </details>
      )}
      {MORE[kind].length > 0 && (
        <p className="mt-2 flex flex-wrap gap-2">
          {MORE[kind].map((m) => (
            <Link key={m.href} href={m.href} className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-brand hover:border-gold">
              {m.label}
            </Link>
          ))}
        </p>
      )}
    </div>
  );
}
