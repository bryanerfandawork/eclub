"use client";

import { useEffect, useState } from "react";
import { useActionState } from "@/lib/action-state";
import { Archive, Pencil } from "lucide-react";
import { addHabit, archiveHabit, updateHabit } from "@/app/actions/habits";
import { addWork } from "@/app/actions/works";
import { notifySaved } from "@/components/step-bar";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { safe } from "@/lib/safe-action";
import type { FormState } from "@/app/actions/auth";

type Dream = { id: string; title: string };

function DreamSelect({ dreams, value }: { dreams: Dream[]; value?: string | null }) {
  if (!dreams.length) return null;
  return (
    <select name="dream_id" className="input text-sm" defaultValue={value !== undefined ? (value ?? "") : dreams.length === 1 ? dreams[0].id : ""}>
      <option value="">Mendukung mimpi… (opsional)</option>
      {dreams.map((d) => (
        <option key={d.id} value={d.id}>
          {d.title}
        </option>
      ))}
    </select>
  );
}

function Chips({ items, onPick }: { items: string[]; onPick: (v: string) => void }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((n) => (
        <button key={n} type="button" onClick={() => onPick(n)} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium hover:border-gold">
          {n}
        </button>
      ))}
    </div>
  );
}

export function AddWork({ existing, dreams, ideas }: { existing: string[]; dreams: Dream[]; ideas: string[] }) {
  const [state, action] = useActionState<FormState, FormData>(addWork, {});
  const [name, setName] = useState("");
  const [open, setOpen] = useState(existing.length === 0);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-3 w-full rounded-xl border border-dashed border-line py-3 text-sm font-semibold text-muted hover:border-gold hover:text-heading">
        + Tambah aktivitas sendiri
      </button>
    );
  return (
    <form
      action={async (fd) => {
        await action(fd);
        notifySaved();
        setName("");
      }}
      className="mt-4 space-y-3 rounded-2xl bg-paper p-4"
    >
      <p className="text-xs font-medium text-muted">Contoh (ketuk untuk memakai):</p>
      <Chips items={ideas.filter((n) => !existing.includes(n))} onPick={setName} />
      <input name="name" value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Misal: Usaha katering, Latihan sepak bola" maxLength={60} />
      <DreamSelect dreams={dreams} />
      <SubmitButton className="btn-primary w-full" pendingText="Menyimpan…">
        Simpan aktivitas
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

const EMOJIS = ["✅", "🙏", "📖", "🏃", "💧", "💰", "📞", "📱", "😴", "🧘", "🥗", "✍️"];

export function AddHabit({ existing, dreams, ideas }: { existing: string[]; dreams: Dream[]; ideas: [string, string][] }) {
  const [state, action] = useActionState<FormState, FormData>(safe(addHabit), {});
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("✅");
  const [open, setOpen] = useState(existing.length === 0);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-3 w-full rounded-xl border border-dashed border-line py-3 text-sm font-semibold text-muted hover:border-gold hover:text-heading">
        + Tambah kebiasaan
      </button>
    );
  return (
    <form
      action={async (fd) => {
        await action(fd);
        notifySaved();
        setName("");
      }}
      className="mt-4 space-y-3 rounded-2xl bg-paper p-4"
    >
      <p className="text-xs font-medium text-muted">Ide cepat (ketuk untuk memakai):</p>
      <div className="flex flex-wrap gap-2">
        {ideas.filter(([, n]) => !existing.includes(n)).map(([e, n]) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              setEmoji(e);
              setName(n);
            }}
            className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium hover:border-gold"
          >
            {e} {n}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <select name="emoji" value={emoji} onChange={(e) => setEmoji(e.target.value)} className="input w-16 px-2 text-center text-lg">
          {EMOJIS.map((e) => (
            <option key={e}>{e}</option>
          ))}
        </select>
        <input name="name" value={name} onChange={(e) => setName(e.target.value)} className="input flex-1" placeholder="Kebiasaan baru" maxLength={60} />
      </div>
      <DreamSelect dreams={dreams} />
      <SubmitButton className="btn-primary w-full" pendingText="Menyimpan…">
        Simpan kebiasaan
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

type Habit = { id: string; name: string; emoji: string; dream_id?: string | null };

/** Satu baris kebiasaan: ubah (nama, ikon, mimpi) atau arsipkan. Riwayat centang tetap tersimpan. */
export function HabitRow({ habit, dreams }: { habit: Habit; dreams: Dream[] }) {
  const [state, action] = useActionState<FormState, FormData>(safe(updateHabit), {});
  const [edit, setEdit] = useState(false);
  const [emoji, setEmoji] = useState(habit.emoji);
  useEffect(() => {
    if (state?.message) setEdit(false);
  }, [state]);
  const dreamTitle = dreams.find((d) => d.id === habit.dream_id)?.title;
  const emojis = EMOJIS.includes(habit.emoji) ? EMOJIS : [habit.emoji, ...EMOJIS];

  if (edit)
    return (
      <li className="rounded-2xl border border-gold/50 bg-paper p-3">
        <form action={action} className="space-y-2">
          <input type="hidden" name="id" value={habit.id} />
          <div className="flex gap-2">
            <select name="emoji" value={emoji} onChange={(e) => setEmoji(e.target.value)} className="input w-16 px-2 text-center text-lg" aria-label="Ikon">
              {emojis.map((e) => (
                <option key={e}>{e}</option>
              ))}
            </select>
            <input name="name" defaultValue={habit.name} className="input flex-1" maxLength={60} required autoFocus aria-label="Nama kebiasaan" />
          </div>
          <DreamSelect dreams={dreams} value={habit.dream_id ?? null} />
          <div className="flex gap-2">
            <button type="button" onClick={() => setEdit(false)} className="btn-ghost flex-1">
              Batal
            </button>
            <SubmitButton className="btn-primary flex-1" pendingText="Menyimpan…">
              Simpan
            </SubmitButton>
          </div>
          <FormMessage state={state} />
        </form>
      </li>
    );

  return (
    <li className="flex items-center gap-3 rounded-2xl border border-line p-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-xl">{habit.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-heading">{habit.name}</span>
        <span className="block truncate text-xs text-muted">{dreamTitle ? `✨ ${dreamTitle}` : "Kebiasaan umum"}</span>
      </span>
      <button type="button" onClick={() => setEdit(true)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-paper hover:text-brand" aria-label="Ubah" title="Ubah">
        <Pencil className="h-4 w-4" />
      </button>
      <form action={archiveHabit} data-confirm={`Berhenti memantau "${habit.name}"? Riwayat centangnya tetap tersimpan.`} data-confirm-ok="Ya, arsipkan">
        <input type="hidden" name="id" value={habit.id} />
        <button className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-paper" aria-label="Arsipkan" title="Arsipkan">
          <Archive className="h-4 w-4" />
        </button>
      </form>
    </li>
  );
}
