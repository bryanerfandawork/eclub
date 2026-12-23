"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { useActionState } from "@/lib/action-state";
import { addFollowups, deleteFollowup, editFollowup, toggleFollowup } from "@/app/actions/followup";
import type { FormState } from "@/app/actions/auth";
import { PendingButton } from "@/components/pending-button";
import { Popover } from "@/components/popover";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { FOLLOWUP_MAX, dueText, followupLate, followupUrl, type Followup, type FollowupRow } from "@/lib/followup";

export type FollowupPerson = { id: string; name: string };

const blank = (me: string): FollowupRow => ({ title: "", user: me, due: "" });

/** Baris isian tindak lanjut (dipakai di form Pekerjaan Selesai dan di kartu tugas). Nilainya dikirim sebagai JSON. */
export function FollowupFields({ people, me, today, start = 0 }: { people: FollowupPerson[]; me: string; today: string; start?: number }) {
  const [rows, setRows] = useState<FollowupRow[]>(() => Array.from({ length: start }, () => blank(me)));
  const set = (i: number, p: Partial<FollowupRow>) => setRows((l) => l.map((r, k) => (k === i ? { ...r, ...p } : r)));
  return (
    <div>
      <input type="hidden" name="followups" value={JSON.stringify(rows)} />
      <ul className="space-y-2">
        {rows.map((r, i) => (
          <li key={i} className="rounded-xl border border-line bg-white p-2.5">
            <div className="flex items-start gap-1.5">
              <input
                value={r.title}
                onChange={(e) => set(i, { title: e.target.value })}
                maxLength={300}
                autoFocus={i > 0 && i === rows.length - 1}
                className="input flex-1 text-sm"
                placeholder={i === 0 ? "mis. Kirim invoice ke pelanggan" : "Tindak lanjut berikutnya"}
                aria-label={`Tindak lanjut ${i + 1}`}
              />
              <button type="button" onClick={() => setRows((l) => l.filter((_, k) => k !== i))} className="grid h-10 w-8 shrink-0 place-items-center text-muted hover:text-danger" aria-label={`Hapus baris ${i + 1}`}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="min-w-0 text-[11px] text-muted">
                Untuk siapa
                <select value={r.user} onChange={(e) => set(i, { user: e.target.value })} className="input mt-0.5 h-10 py-0 text-sm">
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id === me ? "Saya sendiri" : p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-0 text-[11px] text-muted">
                Deadline (opsional)
                <input type="date" value={r.due} min={today} onChange={(e) => set(i, { due: e.target.value })} className="input mt-0.5 h-10 py-0 text-sm" />
              </label>
            </div>
          </li>
        ))}
      </ul>
      {rows.length < FOLLOWUP_MAX && (
        <button type="button" onClick={() => setRows((l) => [...l, blank(me)])} className={`inline-flex items-center gap-1 rounded-full border border-dashed border-line bg-white px-3 py-1.5 text-xs font-semibold text-brand hover:border-gold ${rows.length ? "mt-2" : ""}`}>
          <Plus className="h-3.5 w-3.5" /> {rows.length ? "Tambah poin" : "Tambah tindak lanjut"}
        </button>
      )}
      {rows.length > 0 && <p className="mt-1.5 text-[11px] text-muted">Orangnya langsung dikabari. Poin muncul di Hari ini-nya sampai dicentang. Tanpa deadline = muncul terus.</p>}
    </div>
  );
}

/** Form tambah di kartu tugas. Isian dikosongkan setelah tersimpan. */
export function AddFollowupForm({ ws, task, people, me, today }: { ws: string; task: string; people: FollowupPerson[]; me: string; today: string }) {
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(async (s, f) => {
    const res = await addFollowups(s, f);
    if (res?.message) {
      setRound((n) => n + 1);
      setOpen(false);
    }
    return res;
  }, undefined);
  return (
    <div className="mt-3">
      {open ? (
        <form action={action} className="rounded-2xl bg-paper p-3">
          <input type="hidden" name="ws" value={ws} />
          <input type="hidden" name="task" value={task} />
          <FollowupFields key={round} people={people} me={me} today={today} start={1} />
          <div className="mt-3 flex gap-2">
            <SubmitButton className="btn-primary px-4 py-2 text-sm">Simpan</SubmitButton>
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost px-4 py-2 text-sm">
              Batal
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-line px-3 py-1.5 text-xs font-semibold text-brand hover:border-gold">
          <Plus className="h-3.5 w-3.5" /> Tambah tindak lanjut
        </button>
      )}
      <FormMessage state={state} />
    </div>
  );
}

/** Daftar tindak lanjut: centang, dan (untuk penulis / pemilik / Pengelola) ubah atau hapus. */
export function FollowupList({
  items,
  today,
  me,
  people = [],
  names = {},
  manage = false,
  from = false,
  label,
}: {
  items: (Followup & { ws_name?: string; by?: string | null })[];
  today: string;
  me: string;
  people?: FollowupPerson[];
  names?: Record<string, string>;
  manage?: boolean;
  /** Tampilkan tugas asalnya (halaman Aktivitas & Hari ini). */
  from?: boolean;
  /** Tampilan Hari ini: sembunyikan nama saya, tampilkan aktivitas & penulisnya. */
  label?: "mine";
}) {
  return (
    <ul className="space-y-2">
      {items.map((x) => {
        const late = followupLate(x, today);
        const can = manage || x.created_by === me || x.assignee_id === me;
        const edit = label !== "mine" && !x.done && (manage || x.created_by === me);
        const who = x.assignee_id ? (x.assignee_id === me ? "Saya" : (names[x.assignee_id] ?? "Anggota")) : "Belum ditentukan";
        const meta =
          label === "mine"
            ? [x.done ? "✓ beres" : dueText(x, today), x.by ? `dari ${x.by}` : "catatan sendiri", x.ws_name && `🏢 ${x.ws_name}`, x.task_title]
            : [`👤 ${who}`, x.done ? "✓ beres" : dueText(x, today), from && x.task_title && `dari tugas ${x.task_title}`];
        const text = (
          <>
            <span className={`block text-sm break-words ${x.done ? "text-muted line-through" : "text-ink"}`}>{x.title}</span>
            <span className={`block text-[11px] ${late ? "font-semibold text-danger" : "text-muted"}`}>{meta.filter(Boolean).join(" · ")}</span>
          </>
        );
        return (
          <li key={x.id} className="flex items-start gap-2">
            {can ? (
              <form action={toggleFollowup} data-cheer={x.done ? undefined : "umum"}>
                <input type="hidden" name="id" value={x.id} />
                {x.done && <input type="hidden" name="done" value="1" />}
                <PendingButton className={`flex h-6 w-6 items-center justify-center rounded-md border-2 text-xs ${x.done ? "border-success bg-success text-white" : "border-line bg-white"}`} aria-label={x.done ? "Batal centang" : "Tandai beres"}>
                  {x.done ? "✓" : ""}
                </PendingButton>
              </form>
            ) : (
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-xs ${x.done ? "border-success bg-success text-white" : "border-line"}`}>{x.done ? "✓" : ""}</span>
            )}
            {from || label === "mine" ? (
              <Link href={followupUrl(x)} className="min-w-0 flex-1">
                {text}
              </Link>
            ) : (
              <span className="min-w-0 flex-1">{text}</span>
            )}
            {edit && people.length > 0 && (
              <Popover label="Ubah" title="Ubah tindak lanjut">
                <form action={editFollowup} className="space-y-2">
                  <input type="hidden" name="id" value={x.id} />
                  <input name="title" defaultValue={x.title} required maxLength={300} className="input h-10 text-sm" aria-label="Isi tindak lanjut" />
                  <label className="block text-xs font-semibold text-heading">
                    Untuk siapa
                    <select name="user" defaultValue={x.assignee_id ?? me} className="input mt-1 h-10 py-0 text-sm font-normal">
                      {people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.id === me ? "Saya sendiri" : p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-heading">
                    Deadline (kosong = muncul terus)
                    <input type="date" name="due" defaultValue={x.due_date ?? ""} className="input mt-1 h-10 py-0 text-sm font-normal" />
                  </label>
                  <PendingButton className="btn-primary w-full py-2 text-sm">Simpan</PendingButton>
                </form>
              </Popover>
            )}
            {edit && (
              <form action={deleteFollowup} data-confirm="Yakin hapus tindak lanjut ini?">
                <input type="hidden" name="id" value={x.id} />
                <PendingButton className="pt-1 text-muted hover:text-danger" aria-label="Hapus tindak lanjut">
                  <Trash2 className="h-3.5 w-3.5" />
                </PendingButton>
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}
