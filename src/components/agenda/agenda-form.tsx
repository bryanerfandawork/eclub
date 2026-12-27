"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { saveAgenda, inviteAgenda, saveImport, syncNow } from "@/app/actions/agenda";
import { REMIND_OPTS } from "@/lib/agenda-shared";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

type Opt = { id: string; name: string };
export type WsOpt = Opt & { people: Opt[] };
export type AgendaInit = {
  id?: string;
  title?: string;
  date?: string;
  start?: string;
  end?: string;
  all_day?: boolean;
  location?: string | null;
  description?: string | null;
  workspace_id?: string | null;
  dream_id?: string | null;
  task_id?: string | null;
  remind?: number[];
  guests?: string[];
};

/** Pilih orang dari anggota Aktivitas (centang). */
function PeoplePicker({ people, picked, skip = [] }: { people: Opt[]; picked: string[]; skip?: string[] }) {
  const list = people.filter((p) => !skip.includes(p.id));
  if (!list.length) return <p className="text-xs text-muted">Belum ada anggota lain di aktivitas ini.</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((p) => (
        <label key={p.id} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-heading has-[:checked]:border-brand has-[:checked]:bg-brand/5">
          <input type="checkbox" name="guest" value={p.id} defaultChecked={picked.includes(p.id)} className="accent-[var(--color-brand)]" />
          {p.name}
        </label>
      ))}
    </div>
  );
}

export function AgendaForm({ init = {}, workspaces, dreams, me, today, left }: { init?: AgendaInit; workspaces: WsOpt[]; dreams: Opt[]; me: string; today: string; /** Sisa jatah acara mendatang (gratis); null = tanpa batas. */ left?: number | null }) {
  const [state, action] = useActionState<FormState, FormData>(saveAgenda, undefined);
  const [allDay, setAllDay] = useState(!!init.all_day);
  const [ws, setWs] = useState(init.workspace_id ?? "");
  const remind = init.remind ?? [60];
  const people = workspaces.find((w) => w.id === ws)?.people ?? [];
  const edit = !!init.id;
  return (
    <form action={action} className="space-y-3">
      {init.id && <input type="hidden" name="id" value={init.id} />}
      {init.task_id && <input type="hidden" name="task_id" value={init.task_id} />}
      <label className="block">
        <span className="text-xs font-semibold text-heading">Nama acara *</span>
        <input name="title" className="input" defaultValue={init.title} placeholder="mis. Rapat bulanan, Kelas Minggu pagi, Ketemu klien" maxLength={120} required />
      </label>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <label className="col-span-2 block sm:col-span-1">
          <span className="text-xs font-semibold text-heading">Tanggal *</span>
          <input type="date" name="date" className="input" defaultValue={init.date ?? today} required />
        </label>
        {!allDay && (
          <>
            <label className="block">
              <span className="text-xs font-semibold text-heading">Jam mulai *</span>
              <input type="time" name="start" className="input" defaultValue={init.start ?? "09:00"} required />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-heading">Jam selesai</span>
              <input type="time" name="end" className="input" defaultValue={init.end ?? ""} />
            </label>
          </>
        )}
      </div>
      <label className="flex items-center gap-2 text-sm text-heading">
        <input type="checkbox" name="all_day" value="1" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
        Sepanjang hari (tanpa jam)
      </label>
      <p className="-mt-1 text-[11px] text-muted">Semua jam memakai WIB.</p>
      <input name="location" className="input" defaultValue={init.location ?? ""} placeholder="Tempat atau link meeting (opsional)" maxLength={200} />
      <textarea name="description" rows={2} className="input text-sm" defaultValue={init.description ?? ""} placeholder="Catatan, agenda, yang perlu dibawa (opsional)" maxLength={1000} />

      <fieldset className="rounded-xl bg-paper p-3">
        <legend className="px-1 text-xs font-bold text-heading">🔔 Ingatkan lewat notifikasi HP</legend>
        <div className="flex flex-wrap gap-1.5">
          {REMIND_OPTS.map(([m, label]) => (
            <label key={m} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-heading has-[:checked]:border-brand has-[:checked]:bg-brand/5">
              <input type="checkbox" name="remind" value={m} defaultChecked={remind.includes(m)} className="accent-[var(--color-brand)]" />
              {label}
            </label>
          ))}
        </div>
        {allDay && <p className="mt-1.5 text-[11px] text-muted">Acara sepanjang hari: patokannya jam 07.00 WIB di hari itu.</p>}
      </fieldset>

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-semibold text-heading">Bagian dari aktivitas</span>
          <select name="workspace_id" className="input text-sm" value={ws} onChange={(e) => setWs(e.target.value)}>
            <option value="">— Acara pribadi —</option>
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        {dreams.length > 0 && (
          <label className="block">
            <span className="text-xs font-semibold text-heading">Mendukung mimpi</span>
            <select name="dream_id" className="input text-sm" defaultValue={init.dream_id ?? ""}>
              <option value="">— Tidak dikaitkan —</option>
              {dreams.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <fieldset className="rounded-xl border border-line p-3">
        <legend className="px-1 text-xs font-bold text-heading">👥 {edit ? "Undang orang lagi" : "Undang orang"} (opsional)</legend>
        {ws && <PeoplePicker key={ws} people={people} picked={init.guests ?? []} skip={[me]} />}
        <input name="usernames" className="input mt-2 text-sm" placeholder="atau tulis username EClub, mis. @budi, @sari" autoCapitalize="none" autoCorrect="off" maxLength={400} />
        <p className="mt-1 text-[11px] text-muted">Yang diundang dapat notifikasi, bisa menjawab hadir/tidak, dan ikut diingatkan.</p>
      </fieldset>

      {left !== undefined && left !== null && !edit && <p className="text-xs text-muted">Akun gratis: sisa {left} acara mendatang.</p>}
      <SubmitButton className="btn-primary w-full">{edit ? "Simpan perubahan" : "Simpan acara"}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

/** Undang tambahan dari halaman detail. */
export function InviteAgendaForm({ id, people, skip }: { id: string; people: Opt[]; skip: string[] }) {
  const [state, action] = useActionState<FormState, FormData>(inviteAgenda, undefined);
  const list = people.filter((p) => !skip.includes(p.id));
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      {list.length > 0 && <PeoplePicker people={list} picked={[]} />}
      <div className="flex gap-2">
        <input name="usernames" className="input flex-1 text-sm" placeholder="@username EClub" autoCapitalize="none" autoCorrect="off" maxLength={400} />
        <SubmitButton className="btn-primary shrink-0" pendingText="">
          Undang
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/** Tempel alamat iCal rahasia (Google Calendar). */
export function ImportForm({ current }: { current?: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(saveImport, undefined);
  return (
    <form action={action} className="space-y-2">
      <input name="url" className="input text-sm" defaultValue={current ?? ""} placeholder="https://calendar.google.com/calendar/ical/…/private-…/basic.ics" autoCapitalize="none" autoCorrect="off" maxLength={600} required />
      <SubmitButton className="btn-primary w-full" pendingText="Menyambungkan & mengambil acara…">
        {current ? "Simpan alamat baru" : "Sambungkan"}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

/** Tombol "Sinkronkan sekarang" dengan pesan hasil. */
export function SyncNowForm() {
  const [state, action] = useActionState<FormState, FormData>(syncNow, undefined);
  return (
    <form action={action} className="space-y-2">
      <SubmitButton className="btn border border-line bg-white w-full text-sm text-heading" pendingText="Menyinkronkan…">
        🔄 Sinkronkan sekarang
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
