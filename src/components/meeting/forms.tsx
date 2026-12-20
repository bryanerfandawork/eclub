"use client";

import { useEffect, useRef, useState } from "react";
import { useActionState } from "@/lib/action-state";
import { Send } from "lucide-react";
import { addMeetComment, addMeetPeople, autosaveMeetingNotes, createMeeting, saveMeetingInfo, saveMeetingNotes } from "@/app/actions/meeting";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { SaveStatus, useAutoSave } from "@/components/autosave";
import { MentionBox, type Mention } from "@/components/team/forms";
import { MEET_TEMPLATES } from "@/lib/meeting-shared";
import type { FormState } from "@/app/actions/auth";

type Opt = { id: string; name: string };

/** Mulai / jadwalkan rapat baru. */
export function NewMeetingForm({
  ws, me, today, people, prevs, defaults, agendaOk,
}: {
  ws: string;
  me: string;
  today: string;
  people: Opt[];
  prevs: { id: string; label: string }[];
  defaults: { title?: string; date?: string; start?: string; end?: string; place?: string; agenda?: string; people?: string[]; prev?: string; agenda_id?: string; tpl?: string };
  agendaOk: boolean;
}) {
  const [state, action] = useActionState<FormState, FormData>(createMeeting, undefined);
  const [title, setTitle] = useState(defaults.title ?? "");
  const [agenda, setAgenda] = useState(defaults.agenda ?? "");
  const [tpl, setTpl] = useState(defaults.tpl ?? "");
  const [date, setDate] = useState(defaults.date ?? today);
  const [picked, setPicked] = useState<string[]>(defaults.people?.length ? defaults.people : people.map((p) => p.id));
  const later = date > today || !!defaults.agenda_id;
  const pickTpl = (k: string) => {
    const t = MEET_TEMPLATES.find((x) => x.key === k);
    setTpl(k === tpl ? "" : k);
    if (!t || k === tpl) return;
    if (!title.trim() || MEET_TEMPLATES.some((x) => x.title === title)) setTitle(t.title);
    if (!agenda.trim() || MEET_TEMPLATES.some((x) => x.agenda === agenda)) setAgenda(t.agenda);
  };
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="template" value={tpl} />
      {defaults.agenda_id && <input type="hidden" name="agenda_id" value={defaults.agenda_id} />}
      <div>
        <p className="label">Pakai template (opsional)</p>
        <div className="flex flex-wrap gap-1.5">
          {MEET_TEMPLATES.map((t) => (
            <button key={t.key} type="button" onClick={() => pickTpl(t.key)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${tpl === t.key ? "bg-brand text-white" : "border border-line bg-white text-muted hover:text-heading"}`}>
              {t.emoji} {t.label}
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="label">Judul rapat *</span>
        <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} required placeholder="mis. Rapat mingguan tim promosi" className="input" />
      </label>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="col-span-2 block sm:col-span-2">
          <span className="label">Tanggal</span>
          <input type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </label>
        <label className="block">
          <span className="label">Jam mulai</span>
          <input type="time" name="start" defaultValue={defaults.start} className="input" />
        </label>
        <label className="block">
          <span className="label">Jam selesai</span>
          <input type="time" name="end" defaultValue={defaults.end} className="input" />
        </label>
      </div>
      <label className="block">
        <span className="label">Tempat atau link</span>
        <input name="place" defaultValue={defaults.place} maxLength={300} placeholder="mis. Ruang rapat lt. 2 / link Google Meet" className="input" />
      </label>
      <div>
        <p className="label">Peserta</p>
        <div className="flex flex-wrap gap-1.5">
          {people.map((p) => {
            const on = picked.includes(p.id) || p.id === me;
            return (
              <label key={p.id} className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold ${on ? "bg-brand text-white" : "border border-line bg-white text-muted"}`}>
                <input type="checkbox" name="people" value={p.id} checked={on} disabled={p.id === me} onChange={() => setPicked((x) => (x.includes(p.id) ? x.filter((y) => y !== p.id) : [...x, p.id]))} className="sr-only" />
                {on ? "✓ " : ""}
                {p.name}
              </label>
            );
          })}
        </div>
        <input name="guests" maxLength={600} placeholder="Tamu dari luar (pisahkan dengan koma), mis. Pak Joko, Bu Sari" className="input mt-2 text-sm" />
        <p className="mt-1 text-[11px] text-muted">Kehadiran (hadir / izin / tidak hadir) bisa diubah saat rapat.</p>
      </div>
      <label className="block">
        <span className="label">Agenda</span>
        <textarea name="agenda" value={agenda} onChange={(e) => setAgenda(e.target.value)} rows={4} maxLength={4000} placeholder={"1. Cek tindak lanjut minggu lalu\n2. ..."} className="input text-sm" />
      </label>
      <details className="rounded-xl border border-line bg-white p-3 text-sm" open={!!defaults.prev}>
        <summary className="cursor-pointer font-semibold text-heading">Pengaturan lain</summary>
        <div className="mt-3 space-y-3">
          {prevs.length > 0 && (
            <label className="block">
              <span className="label">Lanjutan dari rapat</span>
              <select name="prev_id" defaultValue={defaults.prev ?? ""} className="input">
                <option value="">Bukan lanjutan</option>
                {prevs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-[11px] text-muted">Tindak lanjut rapat itu akan tampil di rapat ini, dan keduanya tersambung di Riwayat rapat.</span>
            </label>
          )}
          <label className="flex items-start gap-2">
            <input type="checkbox" name="secret" className="mt-1 accent-[#8b2220]" />
            <span>
              <b className="text-heading">🔒 Rahasia</b>
              <span className="block text-xs text-muted">Hanya Anda dan peserta yang bisa membaca catatan ini.</span>
            </span>
          </label>
          {agendaOk && !defaults.agenda_id && (
            <label className="flex items-start gap-2">
              <input type="checkbox" name="make_agenda" defaultChecked className="mt-1 accent-[#8b2220]" />
              <span>
                <b className="text-heading">🗓️ Jadikan Acara juga</b>
                <span className="block text-xs text-muted">Untuk rapat nanti (isi jam mulai): peserta dapat undangan & pengingat HP.</span>
              </span>
            </label>
          )}
        </div>
      </details>
      <div className="grid gap-2 sm:grid-cols-2">
        {!later && (
          <button type="submit" name="mode" value="now" className="btn-primary justify-center">
            ⏱️ Mulai rapat sekarang
          </button>
        )}
        <button type="submit" name="mode" value="later" className={later ? "btn-primary justify-center sm:col-span-2" : "btn-ghost justify-center"}>
          {later ? "Simpan rapat" : "Simpan untuk nanti"}
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/** Kotak catatan: Agenda, Dibahas, Diputuskan, Tindak lanjut. Simpan otomatis saat rapat belum ditutup. */
export function NotesForm({ ws, id, closed, v, mentions }: { ws: string; id: string; closed: boolean; v: { agenda: string; discussed: string; decided: string; followup: string }; mentions: Mention[] }) {
  const [vals, setVals] = useState(v);
  const auto = useAutoSave(closed ? "" : JSON.stringify(vals), () => autosaveMeetingNotes(ws, id, vals));
  const [state, action] = useActionState<FormState, FormData>(saveMeetingNotes, undefined);
  const set = (k: keyof typeof vals) => (e: React.ChangeEvent<HTMLTextAreaElement>) => setVals((x) => ({ ...x, [k]: e.target.value }));
  const box = (k: keyof typeof vals, label: string, hint: string, ph: string, rows: number, max: number) => (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold text-heading">{label}</span>
        <span className="text-[11px] text-muted">{hint}</span>
      </span>
      <textarea name={k} value={vals[k]} onChange={set(k)} rows={Math.max(rows, Math.min(14, vals[k].split("\n").length + 1))} maxLength={max} placeholder={ph} className="input mt-1 text-sm leading-relaxed" />
    </label>
  );
  const tag = mentions[0] ? `@${mentions[0].u ?? mentions[0].name.split(" ")[0].toLowerCase()}` : "@nama";
  return (
    <form action={action} className="space-y-4" data-no-busy={closed ? undefined : true}>
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="id" value={id} />
      {box("agenda", "📋 Agenda", "yang akan dibahas", "1. ...", 2, 4000)}
      {box("discussed", "💬 Dibahas", "poin diskusi & masukan", "Ringkas saja: apa yang dibicarakan, data, masukan peserta…", 4, 12000)}
      {box("decided", "✅ Diputuskan", "satu baris satu keputusan", "Promo Desember pakai diskon 20%\nBudget iklan naik jadi 2 juta", 3, 8000)}
      {box("followup", "🚀 Tindak lanjut", "satu baris satu pekerjaan", `${tag} kirim proposal Jumat\n[Promosi] ${tag} posting IG tiap Senin\n+ desain poster (bukti: foto)\nrapat evaluasi Senin 10.00`, 4, 8000)}
      {closed ? (
        <div className="flex items-center gap-3">
          <SubmitButton>Simpan perubahan</SubmitButton>
          <p className="text-[11px] text-muted">Rapat sudah ditutup: perubahan tercatat di Riwayat perubahan.</p>
        </div>
      ) : (
        <SaveStatus s={auto} />
      )}
      <FormMessage state={state} />
    </form>
  );
}

/** Ubah info rapat (judul, tanggal, jam, tempat, rahasia, lanjutan dari). */
export function MeetingInfoForm({ ws, id, v, prevs }: { ws: string; id: string; v: { title: string; date: string; start: string; end: string; place: string; secret: boolean; prev: string }; prevs: { id: string; label: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveMeetingInfo, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="id" value={id} />
      <input name="title" defaultValue={v.title} maxLength={160} required className="input" aria-label="Judul" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <input type="date" name="date" defaultValue={v.date} className="input col-span-2" aria-label="Tanggal" />
        <input type="time" name="start" defaultValue={v.start} className="input" aria-label="Jam mulai" />
        <input type="time" name="end" defaultValue={v.end} className="input" aria-label="Jam selesai" />
      </div>
      <input name="place" defaultValue={v.place} maxLength={300} placeholder="Tempat atau link" className="input" />
      {prevs.length > 0 && (
        <select name="prev_id" defaultValue={v.prev} className="input" aria-label="Lanjutan dari">
          <option value="">Bukan lanjutan rapat lain</option>
          {prevs.map((p) => (
            <option key={p.id} value={p.id}>
              Lanjutan dari: {p.label}
            </option>
          ))}
        </select>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="secret" defaultChecked={v.secret} className="accent-[#8b2220]" /> 🔒 Rahasia (hanya pembuat & peserta)
      </label>
      <SubmitButton>Simpan</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function AddPeopleForm({ ws, id, people }: { ws: string; id: string; people: Opt[] }) {
  const [state, action] = useActionState<FormState, FormData>(addMeetPeople, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.message) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="id" value={id} />
      {people.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {people.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-muted has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white">
              <input type="checkbox" name="people" value={p.id} className="sr-only" /> {p.name}
            </label>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input name="guests" maxLength={600} placeholder="Tamu dari luar, pisahkan koma" className="input py-1.5 text-sm" />
        <SubmitButton className="btn-ghost shrink-0 px-3 text-sm" pendingText="">
          Tambah
        </SubmitButton>
      </div>
      {state?.error && <FormMessage state={state} />}
    </form>
  );
}

export function MeetCommentForm({ ws, id, mentions }: { ws: string; id: string; mentions: Mention[] }) {
  const [state, action] = useActionState<FormState, FormData>(addMeetComment, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.message) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="id" value={id} />
      <div className="flex items-end gap-2">
        <MentionBox people={mentions} name="body" placeholder="Tanggapi hasil rapat… ketik @ untuk menyebut anggota" maxLength={2000} clear={state?.message ? state : null} />
        <SubmitButton className="btn-primary shrink-0 px-3" pendingText="">
          <Send className="h-4 w-4" />
          <span className="sr-only">Kirim</span>
        </SubmitButton>
      </div>
      {state?.error && <FormMessage state={state} />}
    </form>
  );
}

/** Timer rapat yang sedang berlangsung. */
export function MeetingTimer({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - Date.parse(since)) / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    <span className="font-mono text-2xl font-bold tabular-nums text-heading" suppressHydrationWarning>
      {Math.floor(s / 3600) > 0 ? `${Math.floor(s / 3600)}:` : ""}
      {p(Math.floor((s % 3600) / 60))}:{p(s % 60)}
    </span>
  );
}
