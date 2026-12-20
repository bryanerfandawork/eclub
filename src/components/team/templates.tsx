"use client";

import { safe } from "@/lib/safe-action";
import { useEffect, useRef, useState } from "react";
import { useActionState } from "@/lib/action-state";
import { ArrowDown, ArrowUp, ArrowUpDown, GripVertical } from "lucide-react";
import { applyActivityTemplate, applyChecklistTemplate, deleteTemplate, saveActivityTemplate, saveChecklist, saveChecklistTemplate } from "@/app/actions/team-templates";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

type Item = { id: string; title: string; head?: boolean };
type Tpl = { id: string; name: string; count: number; mine: boolean; note?: string };

/**
 * Checklist yang bisa diubah teksnya & diurutkan ulang.
 * Saat tidak mengubah, tampil daftar biasa (children dari server).
 * Urutkan: tahan ⋮⋮ lalu geser (HP & laptop), atau tombol ↑ ↓.
 */
export function ChecklistEditor({ ws, task, items, children }: { ws: string; task: string; items: Item[]; children: React.ReactNode }) {
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<Item[]>(items);
  const [drag, setDrag] = useState<number | null>(null);
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  const [state, action] = useActionState<FormState, FormData>(safe(saveChecklist), undefined);

  useEffect(() => {
    if (state?.message) setEditing(false);
  }, [state]);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= rows.length || from === to) return;
    setRows((r) => {
      const n = [...r];
      const [x] = n.splice(from, 1);
      n.splice(to, 0, x);
      return n;
    });
  };

  const onMove = (e: React.PointerEvent) => {
    if (drag === null) return;
    const j = refs.current.findIndex((el) => {
      if (!el) return false;
      const b = el.getBoundingClientRect();
      return e.clientY >= b.top && e.clientY <= b.bottom;
    });
    if (j >= 0 && j !== drag) {
      move(drag, j);
      setDrag(j);
    }
  };

  if (!editing)
    return (
      <>
        {items.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setRows(items);
              setEditing(true);
            }}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-gold/70 bg-gold-soft/50 px-3 py-2 text-sm font-semibold text-heading hover:border-gold"
          >
            <ArrowUpDown className="h-4 w-4 text-brand" /> Ubah teks, urutan & grup
          </button>
        ) : null}
        {children}
      </>
    );

  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="task" value={task} />
      <input type="hidden" name="items" value={JSON.stringify(rows)} />
      <p className="text-xs text-muted">Ubah teksnya langsung. Untuk mengubah urutan (termasuk memindah poin ke grup lain), tahan ⋮⋮ lalu geser, atau ketuk panah. Baris berwarna = judul grup.</p>
      <ul className="space-y-1.5" onPointerMove={onMove} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
        {rows.map((r, i) => (
          <li
            key={r.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className={`flex items-center gap-1.5 rounded-xl border p-1.5 ${drag === i ? "border-gold shadow-soft" : "border-line"} ${r.head ? "bg-gold-soft/60" : "bg-white"}`}
          >
            <span
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                setDrag(i);
              }}
              className="grid h-9 w-7 shrink-0 cursor-grab touch-none place-items-center text-muted active:cursor-grabbing"
              aria-label="Tahan lalu geser"
            >
              <GripVertical className="h-4 w-4" />
            </span>
            <input
              value={r.title}
              onChange={(e) => setRows((x) => x.map((y, k) => (k === i ? { ...y, title: e.target.value } : y)))}
              maxLength={160}
              className={`input h-9 min-w-0 flex-1 py-1 text-sm ${r.head ? "font-bold text-brand" : ""}`}
              aria-label={r.head ? `Judul grup ${i + 1}` : `Poin ${i + 1}`}
            />
            <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} className="grid h-9 w-8 place-items-center rounded-lg text-muted hover:bg-paper disabled:opacity-30" aria-label="Naikkan">
              <ArrowUp className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => move(i, i + 1)} disabled={i === rows.length - 1} className="grid h-9 w-8 place-items-center rounded-lg text-muted hover:bg-paper disabled:opacity-30" aria-label="Turunkan">
              <ArrowDown className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <SubmitButton className="btn-primary flex-1 py-2 text-sm">Simpan checklist</SubmitButton>
        <button type="button" onClick={() => setEditing(false)} className="btn-ghost px-4 py-2 text-sm">
          Batal
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/** Simpan checklist jadi template + pakai template checklist. */
export function ChecklistTemplates({ ws, task, templates, canSave }: { ws: string; task: string; templates: Tpl[]; canSave: boolean }) {
  const [saveState, saveAction] = useActionState<FormState, FormData>(safe(saveChecklistTemplate), undefined);
  const [useState_, useAction] = useActionState<FormState, FormData>(safe(applyChecklistTemplate), undefined);
  return (
    <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3 text-sm">
      {templates.length > 0 && (
        <details className="w-full sm:w-auto sm:flex-1">
          <summary className="cursor-pointer list-none rounded-full border border-line px-3 py-1.5 text-center text-xs font-semibold text-heading hover:border-gold">📋 Pakai template checklist</summary>
          <form action={useAction} className="mt-2 space-y-2">
            <input type="hidden" name="ws" value={ws} />
            <input type="hidden" name="task" value={task} />
            <select name="template" className="input h-10 text-sm" required defaultValue="">
              <option value="" disabled>
                Pilih template…
              </option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.count} poin)
                </option>
              ))}
            </select>
            <SubmitButton className="btn-primary w-full py-2 text-sm">Tambahkan poinnya</SubmitButton>
            <FormMessage state={useState_} />
          </form>
        </details>
      )}
      {canSave && (
        <details className="w-full sm:w-auto sm:flex-1">
          <summary className="cursor-pointer list-none rounded-full border border-line px-3 py-1.5 text-center text-xs font-semibold text-heading hover:border-gold">💾 Simpan jadi template</summary>
          <form action={saveAction} className="mt-2 space-y-2">
            <input type="hidden" name="ws" value={ws} />
            <input type="hidden" name="task" value={task} />
            <input name="name" className="input h-10 text-sm" placeholder="Nama template, mis. Alur pesanan kaos" maxLength={80} required />
            <SubmitButton className="btn-primary w-full py-2 text-sm">Simpan template</SubmitButton>
            <FormMessage state={saveState} />
          </form>
        </details>
      )}
    </div>
  );
}

/** Kartu template aktivitas: simpan seluruh isi aktivitas, atau tambahkan isi template ke sini. */
export function ActivityTemplates({
  ws,
  templates,
  people,
  me,
  today,
  level,
}: {
  ws: string;
  templates: Tpl[];
  people: { id: string; name: string }[];
  me: string;
  today: string;
  level: string;
}) {
  const [saveState, saveAction] = useActionState<FormState, FormData>(safe(saveActivityTemplate), undefined);
  const [applyState, applyAction] = useActionState<FormState, FormData>(safe(applyActivityTemplate), undefined);
  return (
    <section className="card p-5" id="template">
      <h2 className="font-bold text-heading">📦 Template</h2>
      <p className="mt-0.5 text-xs text-muted">
        Pekerjaan yang sering berulang (mis. event bulanan, alur pesanan)? Simpan isi aktivitas ini sebagai template: {level.toLowerCase()}, tugas, dan checklist-nya. Lain kali tinggal tambahkan lagi dengan satu ketukan.
      </p>
      {templates.length > 0 && (
        <form action={applyAction} className="mt-3 space-y-2 rounded-2xl bg-paper p-3">
          <input type="hidden" name="ws" value={ws} />
          <p className="text-sm font-semibold text-heading">+ Tambah dari template</p>
          <select name="template" className="input h-10 text-sm" required defaultValue={templates[0].id}>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.count} tugas){t.note ? ` · ${t.note}` : ""}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-xs text-muted">Dikerjakan oleh</span>
              <select name="assignee" defaultValue={me} className="input h-10 text-sm">
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-muted">Mulai</span>
              <input type="date" name="start" defaultValue={today} className="input h-10 text-sm" required />
            </label>
          </div>
          <p className="text-[11px] text-muted">Deadline tiap tugas mengikuti jarak hari di template. Orang & deadline bisa diubah per tugas setelahnya.</p>
          <SubmitButton className="btn-primary w-full py-2 text-sm">Tambahkan ke aktivitas ini</SubmitButton>
          <FormMessage state={applyState} />
        </form>
      )}
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold text-brand">💾 Simpan aktivitas ini jadi template</summary>
        <form action={saveAction} className="mt-2 space-y-2">
          <input type="hidden" name="ws" value={ws} />
          <input name="name" className="input h-10 text-sm" placeholder="Nama template, mis. Event bulanan" maxLength={80} required />
          <SubmitButton className="btn-primary w-full py-2 text-sm">Simpan template</SubmitButton>
          <FormMessage state={saveState} />
        </form>
      </details>
      {templates.some((t) => t.mine) && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs text-muted hover:text-heading">Kelola template saya</summary>
          <ul className="mt-2 space-y-1">
            {templates
              .filter((t) => t.mine)
              .map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate text-ink">{t.name}</span>
                  <form action={deleteTemplate} data-confirm="Yakin hapus template ini?">
                    <input type="hidden" name="ws" value={ws} />
                    <input type="hidden" name="id" value={t.id} />
                    <button className="text-xs font-semibold text-muted hover:text-danger">Hapus</button>
                  </form>
                </li>
              ))}
          </ul>
        </details>
      )}
    </section>
  );
}
