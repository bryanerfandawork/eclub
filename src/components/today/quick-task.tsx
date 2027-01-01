"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FolderInput, Loader2, Lock, Pencil, Plus, Sparkles, X } from "lucide-react";
import { movePlans, quickTarget, saveQuickTask } from "@/app/actions/quick-task";
import { SubmitButton } from "@/components/submit-button";
import { toast } from "@/components/toast";
import { FormMessage } from "@/components/ui";
import { useActionState } from "@/lib/action-state";
import { todayJakarta } from "@/lib/format";
import type { QuickFields, QuickTarget, QuickWs } from "@/lib/quick-task";
import { useBackGuard } from "@/lib/use-back-guard";

type Opt = { id: string; title: string };
export type QuickPlanRow = { id: string; title: string; date: string; ws: string; dream: string; /** Langkah mimpi: tetap rencana pribadi. */ step: boolean };
/** Pilihan terakhir diingat di HP ini, jadi catatan berikutnya tinggal tulis. */
const LAST = "eclub_catat_tugas";
type Last = { ws?: string; section?: string };
const readLast = (): Last => { try { return JSON.parse(localStorage.getItem(LAST) ?? "{}") as Last; } catch { return {}; } };

/** Isi aktivitas (kartu, tugas, orang) dibaca saat dipilih, lalu diingat selama halaman terbuka. */
const seen = new Map<string, Promise<QuickTarget | null>>();
function useTarget(ws: string | null, fresh: unknown) {
  const [got, setGot] = useState<{ ws: string; t: QuickTarget | null } | null>(null);
  useEffect(() => {
    // Setelah menyimpan, daftar tugasnya dibaca lagi supaya yang baru ikut muncul.
    seen.clear();
  }, [fresh]);
  useEffect(() => {
    if (!ws) return;
    let on = true;
    const p = seen.get(ws) ?? quickTarget(ws);
    seen.set(ws, p);
    p.then((t) => on && setGot({ ws, t })).catch(() => {
      seen.delete(ws);
      if (on) setGot({ ws, t: null });
    });
    return () => { on = false; };
  }, [ws, fresh]);
  return ws && got?.ws === ws ? got : null;
}

/** Catat tugas: tulis, pilih deadline, pilih tempatnya. Tersusun sendiri di Aktivitas (Ridha, 2 Jan 2027). */
export function QuickTaskForm({ works, dreams, left, ai, edit, onDone }: { works: QuickWs[]; dreams: Opt[]; /** Sisa rencana pribadi hari ini (Gratis). null = tanpa batas. */ left: number | null; ai: "on" | "locked" | "off"; edit?: QuickPlanRow; onDone?: () => void }) {
  const [state, action] = useActionState(saveQuickTask, undefined);
  const today = todayJakarta();
  const [title, setTitle] = useState(edit?.title ?? "");
  const [date, setDate] = useState(edit?.date ?? today);
  const [ws, setWs] = useState(edit?.ws ?? "");
  const [section, setSection] = useState("");
  const [task, setTask] = useState("");
  const [into, setInto] = useState<"new" | "old">("new");
  const [points, setPoints] = useState("");
  const done = useRef(onDone);
  const sent = useRef({ title: "", points: "" });
  const picked = works.find((w) => w.id === ws);
  const team = !!picked?.team && !edit?.step;
  const got = useTarget(team ? ws : null, state);
  const t = got?.t ?? null;
  const old = !!t && t.tasks.length > 0 && into === "old";

  useEffect(() => {
    if (edit) return;
    const l = readLast();
    if (l.ws && works.some((w) => w.id === l.ws)) {
      setWs(l.ws);
      setSection(l.section ?? "");
    }
    // Cukup sekali saat isian dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!state?.message) return;
    // Yang sudah diketik untuk tugas berikutnya selagi menyimpan tidak ikut terhapus.
    setTitle((v) => (v === sent.current.title ? "" : v));
    setPoints((v) => (v === sent.current.points ? "" : v));
    if (done.current) {
      toast(state.message);
      done.current();
    }
  }, [state]);

  const remember = () => { sent.current = { title, points }; if (!edit) try { localStorage.setItem(LAST, JSON.stringify({ ws, section } satisfies Last)); } catch {} };
  const pickWs = (v: string) => { setWs(v); setSection(""); setTask(""); setInto("new"); };
  const fill = (x: QuickFields) => {
    if (x.title) setTitle(x.title);
    if (x.date) setDate(x.date);
    if (x.ws && works.some((w) => w.id === x.ws)) {
      setWs(x.ws);
      setSection(x.section ?? "");
      setTask(x.task ?? "");
      setInto(x.task ? "old" : "new");
    }
    if (x.points) setPoints(x.points.join("\n"));
  };
  const chip = (on: boolean) => `min-h-9 rounded-full border px-3 py-1.5 text-xs ${on ? "border-brand bg-brand/5 font-bold text-brand" : "border-line bg-white text-heading"}`;
  const pill = (on: boolean) => `rounded-xl px-2 py-2 text-xs font-semibold ${on ? "bg-white text-heading shadow-soft" : "text-muted"}`;

  return (
    <form action={action} onSubmit={remember} className={edit ? "space-y-3" : "mt-3 space-y-3 rounded-2xl bg-paper p-3.5"}>
      {edit && <input type="hidden" name="id" value={edit.id} />}
      <input type="hidden" name="date" value={date} />
      {!edit && ai === "on" && <AiFill onFill={fill} />}
      <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="Tulis tugasnya…" aria-label="Tugas" maxLength={160} required />

      <div>
        <p className="text-xs text-muted">Deadline</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {([["Hari ini", 0], ["Besok", 1], ["1 minggu", 7]] as const).map(([label, n]) => {
            const d = todayJakarta(n);
            return <button key={n} type="button" aria-pressed={date === d} onClick={() => setDate(d)} className={chip(date === d)}>{label}</button>;
          })}
          <input type="date" value={date} min={edit && edit.date < today ? edit.date : today} onChange={(e) => setDate(e.target.value || today)} className="input min-h-9 w-auto flex-1 py-1.5 text-sm" aria-label="Pilih tanggal deadline" />
        </div>
      </div>

      {edit?.step ? (
        <input type="hidden" name="workspace_id" value={ws} />
      ) : (
        <label className="block">
          <span className="text-xs text-muted">Masuk ke</span>
          <select name="workspace_id" value={ws} onChange={(e) => pickWs(e.target.value)} className="input text-sm">
            <option value="">Rencana pribadi</option>
            {works.some((w) => w.team) && (
              <optgroup label="Aktivitas tim">
                {works.filter((w) => w.team).map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}
              </optgroup>
            )}
            {works.some((w) => !w.team) && (
              <optgroup label="Aktivitas sendiri">
                {works.filter((w) => !w.team).map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}
              </optgroup>
            )}
          </select>
        </label>
      )}

      {team && !got && <p className="flex items-center gap-2 text-xs text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Membuka kartunya…</p>}
      {team && got && !t && <p className="text-xs text-danger">Kartunya belum terbuka. Periksa koneksi, lalu pilih lagi aktivitasnya.</p>}
      {team && t && (
        <>
          {t.tasks.length > 0 && (
            <div className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-paper p-1">
              <button type="button" aria-pressed={!old} onClick={() => setInto("new")} className={pill(!old)}>{t.manage ? "Tugas baru" : "Catatan pribadi"}</button>
              <button type="button" aria-pressed={old} onClick={() => setInto("old")} className={pill(old)}>Poin di tugas yang ada</button>
            </div>
          )}
          {old ? (
            <label className="block">
              <span className="text-xs text-muted">Masuk ke checklist tugas</span>
              <select name="task_id" required value={task} onChange={(e) => setTask(e.target.value)} className="input text-sm">
                <option value="" disabled>Pilih tugas</option>
                {[...t.sections, { id: "", name: "Lainnya" }].map((s) => {
                  const list = t.tasks.filter((x) => (x.section_id && t.sections.some((y) => y.id === x.section_id) ? x.section_id : "") === s.id);
                  return list.length > 0 && (
                    <optgroup key={s.id} label={s.name}>
                      {list.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
                    </optgroup>
                  );
                })}
              </select>
            </label>
          ) : t.manage ? (
            <>
              <div className={t.people.length > 1 ? "grid gap-2 sm:grid-cols-2" : ""}>
                {t.sections.length > 0 && (
                  <label className="block">
                    <span className="text-xs text-muted">{t.level}</span>
                    <select name="section_id" required value={t.sections.some((s) => s.id === section) ? section : ""} onChange={(e) => setSection(e.target.value)} className="input text-sm">
                      <option value="" disabled>Pilih kartunya</option>
                      {t.sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </label>
                )}
                {t.people.length > 1 && (
                  <label className="block">
                    <span className="text-xs text-muted">Dikerjakan oleh</span>
                    <select key={ws} name="assignee" defaultValue={t.people[0].id} className="input text-sm">
                      {t.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </label>
                )}
              </div>
              <label className="block">
                <span className="text-xs text-muted">Poin checklist (boleh kosong, satu baris satu poin)</span>
                <textarea name="points" rows={Math.min(8, Math.max(2, points.split("\n").length))} value={points} onChange={(e) => setPoints(e.target.value)} maxLength={5000} className="input text-sm" placeholder={"Siapkan bahan\nMinta tanda tangan"} />
              </label>
            </>
          ) : (
            <p className="text-xs text-muted">Di aktivitas ini Anda anggota, jadi catatannya tersimpan untuk Anda sendiri{t.tasks.length > 0 ? ", atau menjadi poin di tugas Anda" : ""}.</p>
          )}
        </>
      )}
      {!team && dreams.length > 0 && !edit?.step && (
        <select name="dream_id" className="input text-sm text-muted" defaultValue={edit?.dream ?? ""} aria-label="Mimpi yang didukung">
          <option value="">{ws ? "Mimpi: ikut aktivitas" : "Mimpi: tidak dihubungkan"}</option>
          {dreams.map((d) => <option key={d.id} value={d.id}>Mimpi: {d.title}</option>)}
        </select>
      )}

      <SubmitButton className="btn-primary w-full py-3" disabled={team && !t}>
        {edit ? "Simpan" : <><Plus className="h-4 w-4" /> Simpan tugas</>}
      </SubmitButton>
      {(state?.error || !edit) && <FormMessage state={state} />}
      {!edit && left !== null && (
        <p className="text-xs text-muted">
          {left > 0 ? `Paket Gratis: sisa ${left} rencana baru hari ini. ` : "Jatah rencana baru hari ini sudah habis. "}
          <Link href="/fitur-plus" className="font-semibold text-brand">Plus: tanpa batas dan langsung jadi tugas di aktivitas tim ›</Link>
        </p>
      )}
      {!edit && left === null && ai === "locked" && (
        <Link href="/paket" className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand"><Lock className="h-3.5 w-3.5" /> Tulis satu kalimat, AI yang mengisi · Pro AI</Link>
      )}
    </form>
  );
}

/** Pro AI: satu kalimat mengisi semua kolom di bawahnya. Baru tersimpan setelah ditekan Simpan. */
function AiFill({ onFill }: { onFill: (x: QuickFields) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; t: string } | null>(null);
  const ask = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setNote(null);
    const r = await fetch("/api/ai/tugas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as { fields?: QuickFields; error?: string } | null;
    setBusy(false);
    if (!d?.fields?.title) return setNote({ ok: false, t: d?.error ?? (r ? "Belum terbaca. Coba tulis lebih lengkap." : "Koneksi terputus. Coba lagi.") });
    onFill(d.fields);
    setText("");
    setNote({ ok: true, t: "Sudah terisi. Periksa dulu, lalu Simpan." });
  };
  return (
    <div className="rounded-xl border border-gold/50 bg-gold-soft/40 p-2.5">
      <div className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void ask(); } }} maxLength={600} className="input text-sm" placeholder="Jumat depan kirim kontrak pelatih, masuk Legal" aria-label="Tulis satu kalimat, AI yang mengisi" />
        <button type="button" data-no-busy disabled={busy || !text.trim()} onClick={ask} className="flex shrink-0 items-center gap-1.5 rounded-xl bg-gold px-3 text-xs font-bold text-heading disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Isi
        </button>
      </div>
      <p className={`mt-1.5 text-xs ${note && !note.ok ? "text-danger" : "text-muted"}`} role="status">{note?.t ?? "Pro AI: tulis satu kalimat, kolom di bawah terisi sendiri (1 kredit)."}</p>
    </div>
  );
}

/** Ubah rencana: judul, deadline, atau pindahkan ke Aktivitas. */
export function EditPlan({ row, works, dreams, className }: { row: QuickPlanRow; works: QuickWs[]; dreams: Opt[]; className: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-no-busy onClick={(e) => { const d = e.currentTarget.closest("details"); if (d) d.open = false; setOpen(true); }} className={className}><Pencil className="h-3.5 w-3.5" /> Ubah atau pindahkan</button>
      {open && <Sheet title="Ubah tugas" onClose={() => setOpen(false)}>{(leave) => <QuickTaskForm works={works} dreams={dreams} left={null} ai="off" edit={row} onDone={leave} />}</Sheet>}
    </>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: (leave: () => void) => React.ReactNode }) {
  const leave = useBackGuard(onClose);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 text-left backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[92dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-4 pb-8 sm:rounded-3xl sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-heading">{title}</h2>
          <button type="button" data-no-busy onClick={leave} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        {children(leave)}
      </div>
    </div>,
    document.body,
  );
}

/** Rencana lama yang hanya berlabel aktivitas tim: sekali tekan, semuanya jadi tugas di sana. */
export function MovePlans({ ws, name, rows }: { ws: string; name: string; rows: Opt[] }) {
  const [state, action] = useActionState(movePlans, undefined);
  const [open, setOpen] = useState(false);
  const got = useTarget(open ? ws : null, null);
  const t = got?.t;
  return (
    <div className="mt-3 rounded-xl border border-gold/50 bg-gold-soft/50 p-3">
      <p className="text-sm text-heading"><b>{rows.length} catatan {name}</b> belum masuk ke Aktivitas.</p>
      {!open ? (
        <button type="button" data-no-busy onClick={() => setOpen(true)} className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-bold text-white"><FolderInput className="h-4 w-4" /> Masukkan ke Aktivitas</button>
      ) : !got ? (
        <p className="mt-2 flex items-center gap-2 text-xs text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Membuka kartunya…</p>
      ) : !t ? (
        <p className="mt-2 text-xs text-danger">Kartunya belum terbuka. Muat ulang halaman, lalu coba lagi.</p>
      ) : (
        <form action={action} className="mt-2 space-y-2">
          <input type="hidden" name="workspace_id" value={ws} />
          <ul className="space-y-1">
            {rows.map((r) => (
              <li key={r.id}>
                <label className="flex min-h-9 items-center gap-2 text-sm text-ink"><input type="checkbox" name="ids" value={r.id} defaultChecked className="h-4 w-4 accent-brand" /> <span className="min-w-0 break-words">{r.title}</span></label>
              </li>
            ))}
          </ul>
          {t.sections.length > 0 && (
            <select name="section_id" required defaultValue="" className="input text-sm" aria-label={t.level}>
              <option value="" disabled>{t.level}: pilih</option>
              {t.sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
          <SubmitButton className="btn-primary w-full">Masukkan yang dicentang</SubmitButton>
          <FormMessage state={state} />
        </form>
      )}
    </div>
  );
}
