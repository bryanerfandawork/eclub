"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Send, UserPlus } from "lucide-react";
import { DriveField } from "@/components/drive-field";
import { DRIVE_FOLDER } from "@/lib/drive";
import { PROOF_KIND_LIST, PROOF_KINDS } from "@/lib/proof";
import { addComment, addGoal, addItem, postMessage, addSection, addTask, createWorkspace, inviteByUsername, joinByCode, saveTaskResult, setTaskStatus, setUsername, updateTask, updateWorkspace } from "@/app/actions/team";
import { rupiah } from "@/lib/format";
import { MoneyInput } from "@/components/money-input";
import { CLIENT_LABEL, type ClientType } from "@/lib/project-money";
import { ACT_PRESETS, CUSTOM, ICONS, hasDream, hasEnd, levelEx, levelIdeas, levelName, type WsKind } from "@/lib/activity";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";
import { RepeatFields, type ChecklistTpl } from "./repeat";
import { isoDay } from "@/lib/repeat";

type Opt = { id: string; name: string };
type Person = { id: string; name: string; pending?: boolean; u?: string | null };
/** Orang yang bisa di-@mention. `u` = username (boleh kosong: pakai nama). */
export type Mention = { id: string; u: string | null; name: string };

const tagOf = (p: Mention) => p.u ?? p.name.replace(/\s+/g, "");

/**
 * Kotak tulis dengan saran @anggota: ketik @ → muncul semua anggota, ketik @bud → tinggal yang cocok.
 * Orang yang dipilih ikut dikirim (mention_ids) supaya dapat notifikasi HP, walau belum punya username.
 */
export function MentionBox({ people, name, placeholder, maxLength, clear }: { people: Mention[]; name: string; placeholder: string; maxLength: number; clear: unknown }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [q, setQ] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const [hi, setHi] = useState(0);
  const [picked, setPicked] = useState<Mention[]>([]);

  useEffect(() => {
    if (clear) {
      setText("");
      setPicked([]);
      setQ(null);
    }
  }, [clear]);

  const look = (v: string, caret: number) => {
    const m = /(^|\s)@([\p{L}0-9_.]*)$/u.exec(v.slice(0, caret));
    if (m) {
      setQ(m[2].toLowerCase());
      setAt(caret - m[2].length - 1);
      setHi(0);
    } else setQ(null);
  };

  const list =
    q === null
      ? []
      : people
          .filter((p) => !q || (p.u ?? "").toLowerCase().startsWith(q) || p.name.toLowerCase().split(/\s+/).some((w) => w.startsWith(q)) || tagOf(p).toLowerCase().includes(q))
          .slice(0, 8);

  const pick = (p: Mention) => {
    const el = box.current;
    const caret = el?.selectionStart ?? text.length;
    const ins = `@${tagOf(p)} `;
    const v = text.slice(0, at) + ins + text.slice(caret);
    setText(v.slice(0, maxLength));
    setPicked((x) => (x.some((y) => y.id === p.id) ? x : [...x, p]));
    setQ(null);
    requestAnimationFrame(() => {
      el?.focus();
      const pos = at + ins.length;
      el?.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="relative min-w-0 flex-1">
      {picked
        .filter((p) => text.includes(`@${tagOf(p)}`))
        .map((p) => (
          <input key={p.id} type="hidden" name="mention_ids" value={p.id} />
        ))}
      {list.length > 0 && (
        <ul role="listbox" className="absolute bottom-full left-0 z-20 mb-1 max-h-60 w-full overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-soft">
          {list.map((p, i) => (
            <li key={p.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(p)}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${i === hi ? "bg-gold-soft" : "hover:bg-paper"}`}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand/10 text-xs font-bold text-brand">{p.name.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-heading">{p.name}</span>
                  <span className="block truncate text-xs text-muted">@{tagOf(p)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <textarea
        ref={box}
        name={name}
        rows={2}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          look(e.target.value, e.target.selectionStart ?? e.target.value.length);
        }}
        onClick={(e) => look(text, e.currentTarget.selectionStart ?? text.length)}
        onBlur={() => setTimeout(() => setQ(null), 150)}
        onKeyDown={(e) => {
          if (!list.length) return;
          if (e.key === "Escape") return setQ(null);
          if (!["ArrowDown", "ArrowUp", "Enter", "Tab"].includes(e.key)) return;
          e.preventDefault();
          if (e.key === "ArrowDown") setHi((h) => (h + 1) % list.length);
          else if (e.key === "ArrowUp") setHi((h) => (h - 1 + list.length) % list.length);
          else pick(list[hi]);
        }}
        className="input text-sm"
        placeholder={placeholder}
        maxLength={maxLength}
        required
      />
    </div>
  );
}

function DreamSelect({ dreams, value, question }: { dreams: Opt[]; value?: string | null; question?: string }) {
  return (
    <label className="block">
      <span className="label">{question ?? "Pekerjaan ini mendukung mimpi apa?"}</span>
      <select name="dream_id" defaultValue={value ?? ""} className="input">
        <option value="">Tidak dikaitkan ke mimpi (tidak apa-apa)</option>
        {dreams.map((d) => (
          <option key={d.id} value={d.id}>
            ✨ {d.name}
          </option>
        ))}
      </select>
      <span className="mt-1 block text-xs text-muted">Hanya Anda yang melihat mimpi ini, bukan anggota lain.</span>
    </label>
  );
}

/** Tahapan/area, penanggung jawab, target, berulang & tanda penting, dipakai di form tambah & ubah tugas. */
function TaskFields({
  people,
  sections,
  goals,
  me,
  d,
  fixedSection,
  level = "Tahapan",
  collab = false,
  repeat,
  acc = false,
}: {
  people: Person[];
  sections: Opt[] | null;
  goals: Opt[];
  me?: string;
  d?: { assignee_id: string | null; section_id?: string | null; goal_id?: string | null; important?: boolean; helpers?: string[]; need_approval?: boolean };
  /** SQL 066: aktivitas memakai ACC atasan "hanya tugas tertentu" → tampilkan centang per tugas. */
  acc?: boolean;
  /** SQL 028 aktif: bisa ajak lebih dari 1 orang. */
  collab?: boolean;
  /** Form di dalam kartu tahapan/area: sudah pasti. */
  fixedSection?: string;
  /** "Tahapan" (project) atau "Area kerja" (perusahaan). */
  level?: string;
  /** Pilihan Tugas Rutin (SQL 054). Tidak diisi = disembunyikan. */
  repeat?: React.ReactNode;
}) {
  return (
    <>
      {fixedSection && <input type="hidden" name="section_id" value={fixedSection} />}
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs text-muted">Dikerjakan oleh *</span>
          <select name="assignee" className="input text-sm" required defaultValue={d ? (d.assignee_id ?? "") : (people.find((p) => p.id !== me)?.id ?? me ?? "")}>
            {d && !d.assignee_id && (
              <option value="" disabled>
                Pilih orang
              </option>
            )}
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.id === me ? " (saya)" : ""}
                {p.pending ? " · belum menerima undangan" : ""}
              </option>
            ))}
          </select>
        </label>
        {sections !== null && !fixedSection && (
          <label className="block">
            <span className="text-xs text-muted">{level} *</span>
            <select name="section_id" className="input text-sm" required defaultValue={d?.section_id ?? ""}>
              <option value="" disabled>
                Pilih {level.toLowerCase()}
              </option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {collab && people.length > 1 && (
        <details className="rounded-xl border border-line bg-white px-3 py-2" open={!!d?.helpers?.length}>
          <summary className="cursor-pointer text-xs font-semibold text-brand">＋ Ikut mengerjakan (opsional){d?.helpers?.length ? ` · ${d.helpers.length} orang` : ""}</summary>
          <input type="hidden" name="helpers_field" value="1" />
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
            {people.map((p) => (
              <label key={p.id} className="flex items-center gap-1.5 text-sm text-ink">
                <input type="checkbox" name="helpers" value={p.id} defaultChecked={d?.helpers?.includes(p.id)} className="h-4 w-4 accent-brand" />
                {p.name}
                {p.id === me ? " (saya)" : ""}
              </label>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-muted">Tugas juga muncul di halaman Hari ini mereka, dan mereka bisa menandai selesai.</p>
        </details>
      )}
      {sections !== null && (
        <div className="flex flex-wrap items-center gap-3">
          {goals.length > 0 && (
            <select name="goal_id" className="input max-w-xs flex-1 text-sm" defaultValue={d?.goal_id ?? ""}>
              <option value="">Target: tidak dikaitkan</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  🎯 {g.name}
                </option>
              ))}
            </select>
          )}
          <input type="hidden" name="important_field" value="1" />
          <label className="flex items-center gap-2 text-sm font-semibold text-heading">
            <input type="checkbox" name="important" defaultChecked={d?.important} className="h-4 w-4 accent-[#8B2220]" /> Penting
          </label>
        </div>
      )}
      {acc && <AccCheckbox checked={d?.need_approval} />}
      {repeat}
    </>
  );
}

/** Centang "Perlu ACC atasan" untuk satu tugas / tugas rutin (SQL 066). */
export function AccCheckbox({ checked }: { checked?: boolean }) {
  return (
    <label className="flex items-start gap-2 rounded-xl border border-gold/50 bg-gold-soft/50 px-3 py-2 text-sm">
      <input type="hidden" name="acc_field" value="1" />
      <input type="checkbox" name="need_approval" defaultChecked={checked} className="mt-0.5 h-4 w-4 accent-brand" />
      <span>
        <b className="text-heading">🟡 Perlu ACC atasan</b>
        <span className="block text-[11px] text-muted">Saat selesai, tugas dicek atasan dulu sebelum dihitung selesai.</span>
      </span>
    </label>
  );
}

/** Reset form setelah berhasil. */
function useResetOnSuccess(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.message) ref.current?.reset();
  }, [state]);
  return ref;
}

/** Pilih ikon aktivitas. */
function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <span className="label">Ikon</span>
      <input type="hidden" name="icon" value={value} />
      <div className="flex flex-wrap gap-1.5">
        {ICONS.map((i) => (
          <button key={i} type="button" onClick={() => onChange(i)} aria-label={`Ikon ${i}`} className={`flex h-8 w-8 items-center justify-center rounded-lg border text-base ${value === i ? "border-brand bg-brand/10" : "border-line bg-white"}`}>
            {i}
          </button>
        ))}
      </div>
    </div>
  );
}

const BASE_CHOICES = [
  ["company", "🏢", "Perusahaan", "Jangka panjang, mis. usaha Anda"],
  ["project", "🎯", "Project", "Ada nilai & klien, mis. event"],
] as const;

/**
 * Satu-satunya form untuk membuat Aktivitas: Perusahaan, Project, Kuliah, Komunitas, Pengajian, … atau buatan sendiri.
 * Dipakai di menu Aktivitas dan di Keuangan › Project, hasilnya sama persis.
 * `kind` diisi = jenisnya dikunci (mis. "project" dari Keuangan). `acts` = SQL 038 sudah jalan.
 */
export function CreateWorkspaceForm({ dreams, kind: fixed, acts = true, plus = true, freeLimit = 1 }: { dreams: Opt[]; kind?: "company" | "project"; acts?: boolean; /** false = akun gratis: hanya Project. */ plus?: boolean; freeLimit?: number }) {
  const [state, action] = useActionState<FormState, FormData>(createWorkspace, undefined);
  const [type, setType] = useState<string>(fixed ?? (plus ? "company" : "project"));
  const [locked, setLocked] = useState<string | null>(null);
  const kind = type === "company" || type === "project" ? type : "activity";
  const preset = kind === "activity" && type !== CUSTOM ? ACT_PRESETS[type] : null;
  const [icon, setIcon] = useState("📌");
  const [starter, setStarter] = useState(true);
  const pick = (t: string) => {
    if (!plus && t !== "project") return setLocked(t);
    setLocked(null);
    setType(t);
    setIcon(ACT_PRESETS[t]?.icon ?? "📌");
  };
  const choices: [string, string, string, string][] = [
    ...BASE_CHOICES.map((c) => [...c] as [string, string, string, string]),
    ...(acts ? Object.entries(ACT_PRESETS).map(([k, p]) => [k, p.icon, p.label, p.desc] as [string, string, string, string]) : []),
    ...(acts ? [[CUSTOM, "✏️", "Buat sendiri", "Nama & ikon pilihan Anda"] as [string, string, string, string]] : []),
  ];
  const label = kind === "company" ? "perusahaan" : kind === "project" ? "project" : preset ? preset.label.toLowerCase() : "aktivitas";
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="kind" value={kind} />
      {kind === "activity" && <input type="hidden" name="act_type" value={type} />}
      {preset && <input type="hidden" name="kind_label" value={preset.label} />}
      {!fixed && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {choices.map(([k, ic, t, d]) => (
            <button key={k} type="button" onClick={() => pick(k)} className={`rounded-xl border p-3 text-left text-sm ${type === k ? "border-brand bg-brand/5" : "border-line"} ${!plus && k !== "project" ? "opacity-60" : ""}`}>
              <b className="block text-heading">
                {ic} {t}
                {!plus && k !== "project" && <span className="ml-1 text-xs">🔒</span>}
              </b>
              <span className="text-xs text-muted">{d}</span>
            </button>
          ))}
        </div>
      )}
      {!plus && !fixed && (
        <p className={`rounded-xl p-3 text-xs ${locked ? "bg-gold-soft text-heading" : "bg-paper text-muted"}`}>
          {locked ? <b>🔒 {choices.find((c) => c[0] === locked)?.[2]} khusus member Plus. </b> : null}
          Akun gratis bisa membuat {freeLimit} project berjalan. Perusahaan, Kuliah, Komunitas, Pengajian, dan jenis lain tersedia di Plus.{" "}
          <a href="/paket" className="font-semibold text-brand">
            Lihat paket Plus ›
          </a>
        </p>
      )}
      {type === CUSTOM && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">Jenis aktivitas</span>
            <input name="kind_label" className="input" maxLength={30} required placeholder="mis. Arisan RT, Futsal, Les musik" />
          </label>
          <label className="block">
            <span className="label">Nama bagian di dalamnya</span>
            <input name="level_label" className="input" maxLength={30} placeholder="mis. Bagian, Sesi, Divisi" />
          </label>
        </div>
      )}
      {kind === "activity" && <IconPicker value={icon} onChange={setIcon} />}
      <input
        name="name"
        className="input"
        placeholder={
          kind === "project" ? "Nama project, mis. Pelatihan UMKM Kota Jogja" : kind === "company" ? "Nama perusahaan, mis. Katering Bu Ani" : type === "kuliah" ? "mis. Semester 5 Manajemen UGM" : type === "pengajian" ? "mis. Kajian Ahad Pagi Masjid Al-Ikhlas" : type === "komunitas" ? "mis. Komunitas UMKM Jogja" : type === "organisasi" ? "mis. Karang Taruna RW 05" : type === "keluarga" ? "mis. Keluarga Bryan & Ridha" : "Nama aktivitas"
        }
        maxLength={60}
        required
      />
      {hasEnd(kind) && (
        <label className="block">
          <span className="label">{kind === "activity" ? "Tanggal selesai (boleh dikosongkan bila rutin terus)" : "Tanggal selesai (boleh dikosongkan)"}</span>
          <input type="date" name="end_date" className="input" />
        </label>
      )}
      <textarea name="description" rows={2} className="input text-sm" placeholder="Keterangan singkat (opsional)" maxLength={300} />
      {preset && preset.sections.length > 0 && (
        <label className="flex items-start gap-2 rounded-xl bg-paper p-3 text-sm">
          <input type="checkbox" name="starter" checked={starter} onChange={(e) => setStarter(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand" />
          {starter && preset.sections.map((x) => <input key={x} type="hidden" name="section" value={x} />)}
          <span>
            Langsung buat {preset.level.toLowerCase()}: <b className="text-heading">{preset.sections.join(", ")}</b>
            <span className="block text-xs text-muted">Bisa diubah atau ditambah nanti.</span>
          </span>
        </label>
      )}
      {kind === "project" ? (
        <fieldset className="space-y-3 rounded-xl bg-paper p-3">
          <legend className="sr-only">Uang project</legend>
          <p className="text-sm font-semibold text-heading">
            💰 Uang project <span className="font-normal text-muted">(opsional, bisa diisi nanti)</span>
          </p>
          <p className="-mt-2 text-xs text-muted">🔒 Hanya Anda yang melihat. Laba nanti bisa dibagi ke beberapa mimpi di tab Keuangan.</p>
          <label className="block">
            <span className="label">Nilai project</span>
            <MoneyInput name="value" placeholder="mis. 4.000.000" />
          </label>
          <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
            <select name="client_type" defaultValue="client" className="input" aria-label="Jenis klien">
              {(Object.keys(CLIENT_LABEL) as ClientType[]).map((k) => (
                <option key={k} value={k}>
                  {CLIENT_LABEL[k]}
                </option>
              ))}
            </select>
            <input name="client_name" className="input" maxLength={120} placeholder="Nama instansi / klien / kolaborator" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="pic_name" className="input" maxLength={80} placeholder="Nama PIC" />
            <input name="pic_wa" className="input" inputMode="tel" maxLength={20} placeholder="WA PIC, mis. 0812 3456 7890" />
          </div>
        </fieldset>
      ) : (
        <DreamSelect dreams={dreams} question={kind === "company" ? undefined : "Aktivitas ini mendukung mimpi apa?"} />
      )}
      <SubmitButton className="btn-primary w-full">Buat {label}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function WorkspaceSettingsForm({
  id,
  name,
  kind,
  end,
  description,
  dreams,
  dreamId,
  requireProof,
  act,
  plus = true,
}: {
  id: string;
  name: string;
  kind: WsKind;
  end: string | null;
  description: string | null;
  dreams: Opt[];
  dreamId: string | null;
  /** undefined = SQL 028 belum jalan. */ requireProof?: boolean;
  /** undefined = SQL 038 belum jalan. */ act?: { icon: string; kind_label: string | null; level_label: string | null; act_type: string | null };
  /** false = akun gratis: jenis lain terkunci. */ plus?: boolean;
}) {
  const [state, action] = useActionState<FormState, FormData>(updateWorkspace, undefined);
  const [k, setK] = useState<WsKind>(kind);
  const [icon, setIcon] = useState(act?.icon ?? "📌");
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <label className="block">
        <span className="label">Nama</span>
        <input name="name" defaultValue={name} className="input" maxLength={60} required />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label">Jenis</span>
          <select name="kind" value={k} onChange={(e) => setK(e.target.value as WsKind)} className="input">
            <option value="company" disabled={!plus && kind !== "company"}>
              Perusahaan (jangka panjang){!plus && kind !== "company" ? " 🔒 Plus" : ""}
            </option>
            <option value="project">Project (ada nilai & klien)</option>
            {(act || kind === "activity") && (
              <option value="activity" disabled={!plus && kind !== "activity"}>
                Aktivitas lain (kuliah, komunitas, …){!plus && kind !== "activity" ? " 🔒 Plus" : ""}
              </option>
            )}
          </select>
        </label>
        {hasEnd(k) && (
          <label className="block">
            <span className="label">Tanggal selesai</span>
            <input type="date" name="end_date" defaultValue={end ?? ""} className="input" />
          </label>
        )}
      </div>
      {act && k === "activity" && (
        <>
          <input type="hidden" name="act_field" value="1" />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">Jenis aktivitas</span>
              <input name="kind_label" defaultValue={act.kind_label ?? ""} className="input" maxLength={30} placeholder="mis. Kuliah, Arisan RT" />
            </label>
            <label className="block">
              <span className="label">Nama bagian di dalamnya</span>
              <input name="level_label" defaultValue={act.level_label ?? ""} className="input" maxLength={30} placeholder={levelName({ kind: "activity", act_type: act.act_type })} />
            </label>
          </div>
          <IconPicker value={icon} onChange={setIcon} />
        </>
      )}
      <label className="block">
        <span className="label">Keterangan</span>
        <textarea name="description" rows={2} defaultValue={description ?? ""} className="input text-sm" maxLength={300} />
      </label>
      {hasDream(k) ? <DreamSelect dreams={dreams} value={dreamId} question={k === "company" ? undefined : "Aktivitas ini mendukung mimpi apa?"} /> : <p className="rounded-xl bg-paper p-3 text-xs text-muted">Untuk project, laba bisa dibagi ke beberapa mimpi di tab <b>Keuangan</b>.</p>}
      {requireProof !== undefined && (
        <label className="flex items-start gap-2 rounded-xl bg-paper p-3 text-sm">
          <input type="hidden" name="proof_field" value="1" />
          <input type="checkbox" name="require_proof" defaultChecked={requireProof} className="mt-0.5 h-4 w-4 accent-brand" />
          <span>
            <b className="text-heading">Wajib isi bukti saat tugas selesai</b>
            <span className="block text-xs text-muted">Link hasil kerja atau rangkuman singkat, supaya Anda bisa memeriksa hasilnya.</span>
          </span>
        </label>
      )}
      <SubmitButton>Simpan</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function InviteForm({ ws }: { ws: string }) {
  const [state, action] = useActionState<FormState, FormData>(inviteByUsername, undefined);
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="ws" value={ws} />
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">@</span>
          <input name="username" className="input pl-7" placeholder="username EClub" autoCapitalize="none" autoCorrect="off" maxLength={30} required />
        </div>
        <SubmitButton className="btn-primary shrink-0" pendingText="">
          <UserPlus className="h-4 w-4" /> Undang
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function AddTaskForm({
  ws,
  people,
  me,
  today,
  sections,
  goals,
  section,
  collapsed = false,
  level,
  collab,
  templates,
  acc = false,
}: {
  ws: string;
  collab?: boolean;
  /** SQL 066: tampilkan centang "Perlu ACC atasan". */
  acc?: boolean;
  /** Template checklist untuk Tugas Rutin. undefined = SQL 054 belum jalan (pilihan rutin disembunyikan). */
  templates?: ChecklistTpl[];
  people: Person[];
  me: string;
  today: string;
  sections: Opt[] | null;
  goals: Opt[];
  /** Tahapan / area tempat tugas ini ditambahkan. */
  section?: string;
  /** Tampil sebagai tombol "+ Tambah tugas" dulu. */
  collapsed?: boolean;
  level?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(addTask, undefined);
  const ref = useResetOnSuccess(state);
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState(!collapsed);
  const [rep, setRep] = useState("");
  const [start, setStart] = useState(today);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!state?.message) return;
    setRep("");
    setStart(today);
    setRound((n) => n + 1);
  }, [state, today]);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-3 w-full rounded-xl border border-dashed border-line py-2.5 text-sm font-semibold text-muted hover:border-gold hover:text-heading">
        + Tambah tugas
      </button>
    );
  return (
    <form ref={ref} action={action} className="mt-3 space-y-2 rounded-2xl bg-paper p-3.5">
      <input type="hidden" name="ws" value={ws} />
      <input name="title" className="input" placeholder="Tugas, mis. Mendaftarkan NIB / Press pin order 50 pcs" maxLength={160} required autoFocus={collapsed} />
      <TaskFields
        people={people}
        sections={sections}
        goals={goals}
        me={me}
        fixedSection={section}
        level={level}
        collab={collab}
        acc={acc}
        repeat={templates && <RepeatFields key={round} templates={templates} startDay={isoDay(start)} onChange={setRep} people={people.filter((p) => !p.pending)} />}
      />
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-xs text-muted">{rep ? "Mulai tanggal" : "Mulai dikerjakan"}</span>
          <input type="date" name="plan_date" value={start} onChange={(e) => setStart(e.target.value || today)} min={today} className="input text-sm" />
        </label>
        {rep ? (
          <p className="self-end pb-2 text-xs text-muted">Deadline otomatis: hari itu juga.</p>
        ) : (
          <label className="block">
            <span className="text-xs text-muted">Deadline *</span>
            <input type="date" name="due_date" min={today} className="input text-sm" required />
          </label>
        )}
      </div>
      {more ? (
        <textarea name="description" rows={3} className="input text-sm" placeholder="Detail tugas (opsional)" maxLength={2000} />
      ) : (
        <button type="button" onClick={() => setMore(true)} className="text-xs font-semibold text-brand">
          + Tambah detail
        </button>
      )}
      <div className="flex gap-2">
        <SubmitButton className="btn-primary flex-1">{rep ? "Buat tugas rutin" : "Tambah tugas"}</SubmitButton>
        {collapsed && (
          <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
            Tutup
          </button>
        )}
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function EditTaskForm({
  ws,
  task,
  people,
  sections,
  goals,
  level,
  collab,
  repeatReady,
  acc = false,
}: {
  ws: string;
  collab?: boolean;
  /** SQL 066: tampilkan centang "Perlu ACC atasan". */
  acc?: boolean;
  task: { id: string; title: string; description: string | null; assignee_id: string | null; plan_date: string; due_date: string | null; section_id?: string | null; goal_id?: string | null; important?: boolean; helpers?: string[]; repeat_id?: string | null; need_approval?: boolean };
  people: Person[];
  sections: Opt[] | null;
  goals: Opt[];
  level?: string;
  /** SQL 054 aktif: tugas biasa bisa dijadikan rutin. */
  repeatReady?: boolean;
}) {
  const [state, action] = useActionState<FormState, FormData>(updateTask, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="id" value={task.id} />
      <label className="block">
        <span className="label">Judul</span>
        <input name="title" defaultValue={task.title} className="input" maxLength={160} required />
      </label>
      <label className="block">
        <span className="label">Detail</span>
        <textarea name="description" rows={3} defaultValue={task.description ?? ""} className="input text-sm" maxLength={2000} />
      </label>
      <TaskFields
        people={people}
        sections={sections}
        goals={goals}
        d={task}
        level={level}
        collab={collab}
        acc={acc && !task.repeat_id}
        repeat={
          task.repeat_id ? (
            <p className="text-xs text-muted">🔁 Ini tugas rutin. Jadwal diatur di halaman tugas rutinnya (kartu 🔁 di atas). Checklist yang diubah di tugas ini otomatis dipakai juga untuk jadwal berikutnya.</p>
          ) : repeatReady ? (
            <div>
              <RepeatFields withItems={false} startDay={isoDay(task.plan_date)} />
              <p className="mt-1 text-[11px] text-muted">Pilih 🔁 untuk menjadikan tugas ini rutin. Checklist-nya sekarang ikut terbawa tiap kali.</p>
            </div>
          ) : null
        }
      />
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-xs text-muted">Jadwal dikerjakan</span>
          <input type="date" name="plan_date" defaultValue={task.plan_date} className="input text-sm" required />
        </label>
        <label className="block">
          <span className="text-xs text-muted">Deadline *</span>
          <input type="date" name="due_date" defaultValue={task.due_date ?? ""} className="input text-sm" required />
        </label>
      </div>
      <SubmitButton>Simpan perubahan</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function CommentForm({ ws, task, mentions = [] }: { ws: string; task: string; mentions?: Mention[] }) {
  const [state, action] = useActionState<FormState, FormData>(addComment, undefined);
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="task" value={task} />
      <div className="flex items-end gap-2">
        <MentionBox people={mentions} name="body" placeholder={mentions.length ? "Tulis komentar… ketik @ untuk menyebut anggota" : "Tulis komentar…"} maxLength={1000} clear={state?.message ? state : null} />
        <SubmitButton className="btn-primary shrink-0 px-3" pendingText="">
          <Send className="h-4 w-4" />
          <span className="sr-only">Kirim</span>
        </SubmitButton>
      </div>
      {mentions.length > 0 && <p className="text-[11px] text-muted">Ketik @ lalu pilih nama. Yang disebut langsung dapat notifikasi di HP.</p>}
      {state?.error && <FormMessage state={state} />}
    </form>
  );
}

export function JoinForm({ code }: { code: string }) {
  const [state, action] = useActionState<FormState, FormData>(joinByCode, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="code" value={code} />
      <SubmitButton className="btn-primary w-full py-3" pendingText="Bergabung…">
        Terima undangan & gabung
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function UsernameForm({ current }: { current: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(setUsername, undefined);
  return (
    <form action={action} id="username" className="card mt-5 scroll-mt-24 space-y-3 p-5 lg:p-7">
      <div>
        <h2 className="font-bold text-heading">Username EClub</h2>
        <p className="mt-0.5 text-xs text-muted">Dipakai teman untuk mengundang Anda ke aktivitas mereka. Huruf kecil, angka, titik, atau garis bawah.</p>
      </div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">@</span>
          <input name="username" defaultValue={current ?? ""} className="input pl-7" autoCapitalize="none" autoCorrect="off" minLength={3} maxLength={20} pattern="[a-zA-Z0-9_.]{3,20}" required />
        </div>
        <SubmitButton className="btn-primary shrink-0">Simpan</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/** Tambah tahapan (project) atau area kerja (perusahaan). Bisa ketuk contoh, atau tulis beberapa sekaligus dipisah koma. */
export function SectionForm({ ws, existing, w }: { ws: string; existing: string[]; w: { kind: string; act_type?: string | null; level_label?: string | null } }) {
  const [state, action] = useActionState<FormState, FormData>(addSection, undefined);
  const ref = useResetOnSuccess(state);
  const [val, setVal] = useState("");
  useEffect(() => {
    if (state?.message) setVal("");
  }, [state]);
  const ideas = levelIdeas(w).filter((i) => !existing.some((e) => e.toLowerCase() === i.toLowerCase()));
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="ws" value={ws} />
      <div className="flex gap-2">
        <input name="name" value={val} onChange={(e) => setVal(e.target.value)} className="input" placeholder={`${levelName(w)}, mis. ${levelEx(w)}`} maxLength={200} required />
        <SubmitButton className="btn-primary shrink-0" pendingText="">
          Tambah
        </SubmitButton>
      </div>
      {ideas.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted">Contoh:</span>
          {ideas.map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => setVal((v) => (v.split(",").map((x) => x.trim()).includes(i) ? v : v.trim() ? `${v.replace(/,\s*$/, "")}, ${i}` : i))}
              className="rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-heading hover:border-gold"
            >
              + {i}
            </button>
          ))}
        </div>
      )}
      <FormMessage state={state} />
    </form>
  );
}

export function GoalForm({ ws }: { ws: string }) {
  const [state, action] = useActionState<FormState, FormData>(addGoal, undefined);
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="space-y-2 rounded-2xl bg-paper p-3.5">
      <input type="hidden" name="ws" value={ws} />
      <input name="title" className="input" placeholder="Target, mis. Omzet Desember / 100 pelanggan baru" maxLength={120} required />
      <div className="grid grid-cols-3 gap-2">
        <input name="target" inputMode="decimal" className="input text-sm" placeholder="Angka target" />
        <input name="unit" className="input text-sm" placeholder="Satuan (Rp, pcs…)" maxLength={20} />
        <input type="date" name="due_date" className="input text-sm" aria-label="Batas waktu" />
      </div>
      <SubmitButton className="btn-primary w-full">Tambah target</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

type PocketOpt = { id: string; name: string; wallet: string };

/** Pemilik: setelah tugas selesai, ada hasil yang mau ditabung untuk mimpi? */
export function ResultForm({ ws, task, pockets, dreams, dreamId }: { ws: string; task: string; pockets: PocketOpt[]; dreams: Opt[]; dreamId: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(saveTaskResult, undefined);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  if (state?.message) return <p className="rounded-xl bg-success/10 px-3.5 py-2.5 text-sm text-success">{state.message}</p>;
  if (!open)
    return (
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen(true)} className="btn-primary px-4 py-2 text-sm">
          Ya, tabung untuk mimpi
        </button>
        <form action={action}>
          <input type="hidden" name="ws" value={ws} />
          <input type="hidden" name="id" value={task} />
          <input type="hidden" name="skip" value="1" />
          <SubmitButton className="btn-ghost px-4 py-2 text-sm" pendingText="…">
            Tidak, lewati
          </SubmitButton>
        </form>
      </div>
    );
  if (!pockets.length || !dreams.length)
    return <p className="text-sm text-muted">{!dreams.length ? "Tulis mimpi Anda dulu di My Dreams, lalu kembali ke sini." : "Buat kantong keuangan dulu di menu Keuangan."}</p>;
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="id" value={task} />
      <label className="block">
        <span className="text-xs text-muted">Nominal yang ditabung</span>
        <input name="amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} className="input" placeholder="mis. 500000" required />
        {Number(amount) > 0 && <span className="mt-0.5 block text-xs text-muted">{rupiah(Number(amount))}</span>}
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs text-muted">Disimpan di kantong / rekening</span>
          <select name="pocket_id" className="input text-sm" defaultValue={pockets[0].id}>
            {pockets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.wallet === "business" ? "🏪" : "🙂"} {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs text-muted">Untuk mimpi</span>
          <select name="dream_id" className="input text-sm" defaultValue={dreamId ?? dreams[0].id}>
            {dreams.map((d) => (
              <option key={d.id} value={d.id}>
                ✨ {d.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm text-ink">
        <input type="checkbox" name="as_income" defaultChecked className="mt-0.5 h-4 w-4 accent-[#8B2220]" />
        <span>Catat juga sebagai uang masuk di kantong ini (hapus centang kalau uangnya sudah pernah dicatat).</span>
      </label>
      <div className="flex gap-2">
        <SubmitButton className="btn-primary flex-1">Simpan</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
          Batal
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/** Tambah langkah checklist (boleh beberapa baris sekaligus). */
/** Tombol kirim yang membawa jenis isian (poin / judul grup). */
function KindButton({ kind, children }: { kind: "item" | "head"; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name="kind" value={kind} disabled={pending} className={`${kind === "item" ? "btn-primary" : "btn-ghost"} flex-1 px-3 py-2 text-sm`}>
      {children}
    </button>
  );
}

/**
 * Tambah checklist. Tanpa `group`: pilih "+ Poin" atau "+ Judul grup" (mis. Konten, Kebersihan).
 * Dengan `group`: form kecil di bawah judul grup, poin baru masuk ke grup itu.
 */
/** Pilihan "wajib bukti" untuk poin checklist (SQL 068). */
export function ProofKindSelect({ defaultValue = "", compact = false }: { defaultValue?: string | null; compact?: boolean }) {
  return (
    <label className={`flex items-center gap-2 text-xs font-semibold text-heading ${compact ? "" : "rounded-lg bg-paper px-2 py-1"}`}>
      <span className="shrink-0">Wajib bukti</span>
      <select name="proof_kind" defaultValue={defaultValue ?? ""} className="input h-8 py-0 text-xs font-normal">
        <option value="">Tidak perlu</option>
        {PROOF_KIND_LIST.map((k) => (
          <option key={k} value={k}>
            {PROOF_KINDS[k].icon} {PROOF_KINDS[k].label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ItemForm({ ws, task, group, label }: { ws: string; task: string; group?: string; label?: string }) {
  const [state, action] = useActionState<FormState, FormData>(addItem, undefined);
  const ref = useResetOnSuccess(state);
  const [open, setOpen] = useState(false);
  if (group && !open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-1 ml-8 text-xs font-semibold text-brand hover:underline">
        + Poin di {label ?? "grup ini"}
      </button>
    );
  return (
    <form ref={ref} action={action} className={group ? "mt-1 ml-8 space-y-1" : "mt-3 space-y-1.5 border-t border-line pt-3"}>
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="task" value={task} />
      {group && <input type="hidden" name="group" value={group} />}
      <input name="title" className="input h-10 text-sm" placeholder={group ? `Poin baru di ${label ?? "grup ini"}` : "Tulis poin, mis. Upload Instagram"} maxLength={158} required autoFocus={!!group} />
      <ProofKindSelect />
      <div className="flex gap-2">
        <KindButton kind="item">+ Poin</KindButton>
        {!group ? (
          <KindButton kind="head">+ Judul grup</KindButton>
        ) : (
          <button type="button" onClick={() => setOpen(false)} className="px-3 text-xs font-semibold text-muted">
            Tutup
          </button>
        )}
      </div>
      {!group && <p className="text-[11px] text-muted">Judul grup untuk mengelompokkan, mis. <b>Konten</b> lalu poin Upload Instagram, Upload TikTok.</p>}
      {state?.error && <FormMessage state={state} />}
    </form>
  );
}

export function MessageForm({ ws, mentions = [] }: { ws: string; mentions?: Mention[] }) {
  const [state, action] = useActionState<FormState, FormData>(postMessage, undefined);
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="ws" value={ws} />
      <div className="flex items-end gap-2">
        <MentionBox people={mentions} name="body" placeholder={mentions.length ? "Tulis pesan untuk semua anggota… ketik @ untuk menyebut orang" : "Tulis pesan untuk semua anggota…"} maxLength={2000} clear={state?.message ? state : null} />
        <SubmitButton className="btn-primary shrink-0 px-3" pendingText="">
          <Send className="h-4 w-4" />
          <span className="sr-only">Kirim</span>
        </SubmitButton>
      </div>
      {mentions.length > 0 && <p className="text-[11px] text-muted">Ketik @ lalu pilih nama. Yang disebut langsung dapat notifikasi di HP.</p>}
      {state?.error && <FormMessage state={state} />}
    </form>
  );
}

/** Tandai selesai + bukti (link hasil kerja / rangkuman). */
export function DoneForm({ task, required, link, note, wsName = "Aktivitas", title = "Bukti kerja" }: { task: string; required: boolean; link?: string | null; note?: string | null; wsName?: string; title?: string }) {
  return (
    <form action={setTaskStatus} id="selesai" className="scroll-mt-24 space-y-2 rounded-2xl border border-success/30 bg-success/5 p-3.5">
      <input type="hidden" name="id" value={task} />
      <input type="hidden" name="to" value="done" />
      <p className="text-sm font-bold text-heading">Bukti pekerjaan selesai {required ? "*" : "(opsional)"}</p>
      <DriveField name="proof_link" defaultValue={link} label={title} folder={[DRIVE_FOLDER.tugas, wsName]} accept="image/*,video/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx" placeholder="Tempel link hasil kerja, mis. Google Drive / postingan / foto" />
      <textarea name="proof_note" rows={2} defaultValue={note ?? ""} className="input text-sm" placeholder="Rangkuman singkat, mis. 50 pcs sudah dikirim via JNE, resi 123…" maxLength={2000} />
      {required && <p className="text-[11px] text-muted">Wajib isi salah satu: upload/link bukti atau rangkuman.</p>}
      <SubmitButton className="btn-primary w-full">✓ Tandai selesai</SubmitButton>
    </form>
  );
}
