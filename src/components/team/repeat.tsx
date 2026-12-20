"use client";

import { safe } from "@/lib/safe-action";
import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { saveRepeat } from "@/app/actions/team";
import { AccCheckbox } from "@/components/team/forms";
import { DAY_SHORT, LATE_OPTIONS, lateDaysLabel, type RepeatFreq } from "@/lib/repeat";
import { HEAD_RE } from "@/lib/checklist";
import { PROOF_KIND_LIST, PROOF_KINDS, formatLine, parseLine, type LineMeta } from "@/lib/proof";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

export type ChecklistTpl = { id: string; name: string; items: string[] };
type Opt = { id: string; name: string; /** username, untuk CC di teks poin. */ u?: string | null };

/**
 * Pilihan "Ulangi" untuk tugas: sekali saja / setiap hari / hari tertentu / setiap bulan,
 * plus checklist yang selalu ikut tiap kali tugasnya muncul (bisa diisi dari template checklist).
 */
export function RepeatFields({
  d,
  templates = [],
  startDay = 1,
  withItems = true,
  onChange,
  allowNone = true,
  people,
}: {
  d?: { freq?: RepeatFreq | null; days?: number[]; items?: string[] };
  templates?: ChecklistTpl[];
  /** Hari mulai (1 = Senin) → pilihan awal untuk "hari tertentu". */
  startDay?: number;
  withItems?: boolean;
  onChange?: (freq: string) => void;
  allowNone?: boolean;
  /** Anggota aktif, untuk CC per poin. */
  people?: Opt[];
}) {
  const [freq, setFreq] = useState<string>(d?.freq ?? (allowNone ? "" : "daily"));
  const [days, setDays] = useState<number[]>(d?.days?.length ? d.days : [startDay]);
  const [items, setItems] = useState((d?.items ?? []).join("\n"));
  const pick = (v: string) => {
    setFreq(v);
    onChange?.(v);
  };
  const toggle = (n: number) => setDays((x) => (x.includes(n) ? (x.length > 1 ? x.filter((y) => y !== n) : x) : [...x, n].sort()));
  return (
    <div className="space-y-2">
      <input type="hidden" name="repeat_field" value="1" />
      <select name="repeat" value={freq} onChange={(e) => pick(e.target.value)} className="input w-auto text-sm" aria-label="Ulangi">
        {allowNone && <option value="">Sekali saja</option>}
        <option value="daily">🔁 Setiap hari</option>
        <option value="days">🔁 Hari tertentu / mingguan</option>
        <option value="monthly">🔁 Setiap bulan</option>
      </select>
      {freq === "days" && (
        <div className="flex flex-wrap gap-1.5">
          {DAY_SHORT.map((l, i) => (
            <label key={l} className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold ${days.includes(i + 1) ? "border-brand bg-brand text-white" : "border-line bg-white text-muted"}`}>
              <input type="checkbox" name="repeat_days" value={i + 1} checked={days.includes(i + 1)} onChange={() => toggle(i + 1)} className="sr-only" />
              {l}
            </label>
          ))}
        </div>
      )}
      {freq !== "" && withItems && (
        <div className="rounded-xl border border-line bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-heading">Checklist tiap kali (opsional)</span>
            {templates.length > 0 && (
              <select
                className="input h-8 w-auto py-0 text-xs"
                value=""
                aria-label="Pakai template checklist"
                onChange={(e) => {
                  const t = templates.find((x) => x.id === e.target.value);
                  if (t) setItems(t.items.join("\n"));
                }}
              >
                <option value="">📋 Pakai template…</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <textarea name="repeat_items" rows={3} value={items} onChange={(e) => setItems(e.target.value)} className="input mt-2 text-sm" placeholder={"Satu poin per baris. Awali # untuk judul grup, mis.\n# Konten\nUpload Instagram (bukti: link)\nUpload TikTok\n# Kebersihan\nMenyapu toko (bukti: foto)"} maxLength={4000} />
          <p className="mt-1 text-[11px] text-muted">Tulis <b># Judul</b> untuk membuat grup. Tiap jadwal, tugas ini muncul sendiri di Hari ini orang yang mengerjakan, lengkap dengan checklist kosong.</p>
          <PointPicker text={items} onChange={setItems} people={people} />
        </div>
      )}
    </div>
  );
}

/**
 * Pengaturan per poin untuk checklist tugas rutin: wajib bukti, CC orang, deadline (SQL 068/069).
 * Disimpan sebagai teks di akhir poin, mis. "(bukti: foto) (cc: @rina) (deadline: +1 hari)", jadi ikut ke setiap jadwal berikutnya.
 */
function PointPicker({ text, onChange, people = [] }: { text: string; onChange: (v: string) => void; people?: Opt[] }) {
  const lines = text.split(/\r?\n/);
  const rows = lines.map((l, i) => ({ i, raw: l.trim() })).filter((r) => r.raw && !HEAD_RE.test(r.raw));
  if (!rows.length) return null;
  const ccOf = (p: Opt) => (p.u ? `@${p.u}` : p.id);
  const set = (i: number, patch: Partial<LineMeta>) => {
    const next = [...lines];
    next[i] = formatLine({ ...parseLine(next[i]), ...patch });
    onChange(next.join("\n"));
  };
  return (
    <div className="mt-2 space-y-2 rounded-lg bg-paper p-2.5">
      <p className="text-[11px] font-bold text-heading">⚙️ Pengaturan tiap poin (ikut setiap jadwal)</p>
      {rows.map((r) => {
        const m = parseLine(r.raw);
        const who = m.cc ? people.find((p) => ccOf(p).toLowerCase() === m.cc!.toLowerCase() || p.id === m.cc) : undefined;
        return (
          <div key={r.i} className="space-y-1 border-b border-line/70 pb-2 last:border-0 last:pb-0">
            <p className="truncate text-xs font-semibold text-ink">{m.title.replace(/^[-•*\d.)\s]+/, "")}</p>
            <div className="flex flex-wrap gap-1.5">
              <select value={m.kind ?? ""} onChange={(e) => set(r.i, { kind: (e.target.value || null) as LineMeta["kind"] })} className="input h-8 w-auto py-0 text-xs" aria-label={`Wajib bukti untuk ${m.title}`}>
                <option value="">Tanpa bukti</option>
                {PROOF_KIND_LIST.map((k) => (
                  <option key={k} value={k}>
                    {PROOF_KINDS[k].icon} Bukti {PROOF_KINDS[k].label.toLowerCase()}
                  </option>
                ))}
              </select>
              {people.length > 0 && (
                <select value={who?.id ?? (m.cc ? "?" : "")} onChange={(e) => set(r.i, { cc: e.target.value ? ccOf(people.find((p) => p.id === e.target.value)!) : null })} className="input h-8 w-auto py-0 text-xs" aria-label={`CC untuk ${m.title}`}>
                  <option value="">Tanpa CC</option>
                  {m.cc && !who && <option value="?">👤 {m.cc}</option>}
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      👤 {p.name}
                    </option>
                  ))}
                </select>
              )}
              <select value={m.due == null ? "" : String(m.due)} onChange={(e) => set(r.i, { due: e.target.value === "" ? null : Number(e.target.value) })} className="input h-8 w-auto py-0 text-xs" aria-label={`Deadline untuk ${m.title}`}>
                <option value="">Tanpa deadline</option>
                <option value="0">⏰ Hari itu juga</option>
                {[1, 2, 3, 7].map((n) => (
                  <option key={n} value={n}>
                    ⏰ {n} hari kemudian
                  </option>
                ))}
                {m.due != null && ![0, 1, 2, 3, 7].includes(m.due) && <option value={m.due}>⏰ {m.due} hari kemudian</option>}
              </select>
            </div>
          </div>
        );
      })}
      <p className="text-[10px] text-muted">Poin wajib bukti baru bisa dicentang setelah buktinya diisi. Orang yang di-CC dapat poinnya di Hari ini-nya setiap jadwal.</p>
    </div>
  );
}

/** Ubah aturan tugas rutin (halaman Tugas Rutin). */
export function RepeatRuleForm({
  ws,
  rule,
  people,
  sections,
  level,
  templates,
  acc = false,
  late,
}: {
  ws: string;
  /** SQL 077: tenggat bila terlewat. value null = ikut aktivitas (wsDays). Tidak dikirim = SQL belum jalan. */
  late?: { value: number | null; wsDays: number };
  /** SQL 066: aktivitas memakai ACC "hanya tugas tertentu". */
  acc?: boolean;
  rule: { id: string; title: string; description: string | null; assignee_id: string | null; helpers: string[]; section_id: string | null; important: boolean; freq: RepeatFreq; days: number[]; items: string[]; end_date: string | null; need_approval?: boolean };
  people: Opt[];
  sections: Opt[] | null;
  level: string;
  templates: ChecklistTpl[];
}) {
  const [state, action] = useActionState<FormState, FormData>(safe(saveRepeat), undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="id" value={rule.id} />
      <label className="block">
        <span className="label">Nama tugas</span>
        <input name="title" defaultValue={rule.title} className="input" maxLength={160} required />
      </label>
      <label className="block">
        <span className="label">Detail (opsional)</span>
        <textarea name="description" rows={2} defaultValue={rule.description ?? ""} className="input text-sm" maxLength={2000} />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs text-muted">Dikerjakan oleh *</span>
          <select name="assignee" className="input text-sm" required defaultValue={rule.assignee_id ?? ""}>
            <option value="" disabled>
              Pilih orang
            </option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {sections !== null && (
          <label className="block">
            <span className="text-xs text-muted">{level}</span>
            <select name="section_id" className="input text-sm" defaultValue={rule.section_id ?? ""}>
              <option value="">Tanpa {level.toLowerCase()}</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {people.length > 1 && (
        <details className="rounded-xl border border-line bg-white px-3 py-2" open={rule.helpers.length > 0}>
          <summary className="cursor-pointer text-xs font-semibold text-brand">＋ Ikut mengerjakan (opsional)</summary>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
            {people.map((p) => (
              <label key={p.id} className="flex items-center gap-1.5 text-sm text-ink">
                <input type="checkbox" name="helpers" value={p.id} defaultChecked={rule.helpers.includes(p.id)} className="h-4 w-4 accent-brand" />
                {p.name}
              </label>
            ))}
          </div>
        </details>
      )}
      <div>
        <span className="label">Jadwal</span>
        <RepeatFields d={rule} templates={templates} allowNone={false} people={people} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm font-semibold text-heading">
          <input type="checkbox" name="important" defaultChecked={rule.important} className="h-4 w-4 accent-[#8B2220]" /> Penting
        </label>
        <label className="flex items-center gap-2 text-sm text-muted">
          Berhenti otomatis tgl
          <input type="date" name="end_date" defaultValue={rule.end_date ?? ""} className="input h-9 w-auto py-1 text-sm" />
        </label>
      </div>
      {late && (
        <label className="block rounded-xl border border-line bg-white p-3">
          <input type="hidden" name="late_field" value="1" />
          <span className="text-xs font-semibold text-heading">⏰ Kalau belum beres di harinya, masih boleh diselesaikan</span>
          <select name="late_days" defaultValue={late.value === null ? "" : String(late.value)} className="input mt-1.5 text-sm">
            <option value="">Ikut pengaturan aktivitas ({lateDaysLabel(late.wsDays).toLowerCase()})</option>
            {LATE_OPTIONS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-[11px] text-muted">Diselesaikan dalam tenggat = &quot;Selesai terlambat&quot;. Lewat tenggat = &quot;Terlewat&quot; lalu masuk Arsip. Atasan diberi tahu poin yang kurang.</span>
        </label>
      )}
      {acc && <AccCheckbox checked={rule.need_approval} />}
      <label className="flex items-start gap-2 rounded-xl bg-paper p-3 text-sm text-ink">
        <input type="checkbox" name="apply_today" defaultChecked className="mt-0.5 h-4 w-4 accent-brand" />
        <span>Ubah juga tugas hari ini yang belum selesai. Kalau tidak dicentang, perubahan berlaku mulai jadwal berikutnya.</span>
      </label>
      <SubmitButton className="btn-primary w-full">Simpan tugas rutin</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
