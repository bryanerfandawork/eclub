"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useActionState } from "@/lib/action-state";
import { ArrowDown, ArrowUp, Check, ChevronDown, EyeOff, Loader2, Pencil, Plus, RefreshCw, RotateCcw, Sparkles, X } from "lucide-react";
import { addSkill, moveEntry, pickSource, refreshEntry, saveCvProfile, saveEntry, setIncluded } from "@/app/actions/cv";
import { SubmitButton } from "@/components/submit-button";
import { askConfirm } from "@/components/confirm";
import { FormMessage } from "@/components/ui";
import { bullets, dateRange, duration, SECTIONS, sectionOf, type CvAiAnalysis, type CvEntry, type CvProfile, type CvSection, type CvSuggestion } from "@/lib/cv";

/** Status AI di halaman CV: "pro" = boleh pakai, "upsell" = tampilkan ajakan Pro AI, "off" = AI belum menyala. */
export type AiMode = "pro" | "upsell" | "off";

async function callAi(body: Record<string, unknown>): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string; topup?: boolean }> {
  const r = await fetch("/api/ai/cv", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) return { ok: false, error: String(j.error ?? "AI belum berhasil menulis."), topup: !!j.topup };
  return { ok: true, data: j };
}

function AiError({ err }: { err: { error: string; topup?: boolean } | null }) {
  if (!err) return null;
  return (
    <p className="mt-2 text-xs text-danger">
      {err.error}{" "}
      {err.topup && (
        <Link href="/beli/kredit" className="font-semibold text-brand underline">
          Tambah Kredit AI
        </Link>
      )}
    </p>
  );
}

function ProLink({ what }: { what: string }) {
  return (
    <Link href="/paket#pro-ai" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
      <Sparkles className="h-3.5 w-3.5 text-gold" /> {what} dengan AI (Pro AI)
    </Link>
  );
}

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/* ------------------------------------------------------------------ */
/* 1. Bahan dari EClub: pilih masuk atau lewati                         */
/* ------------------------------------------------------------------ */

export function SuggestionList({ items }: { items: CvSuggestion[] }) {
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const pick = (s: CvSuggestion, include: boolean) => {
    const k = `${s.source}:${s.source_id}`;
    setBusy(k);
    setErr(null);
    start(async () => {
      const r = await pickSource(s.source, s.source_id, include);
      if (r?.error) setErr(r.error);
      setBusy(null);
    });
  };
  if (!items.length)
    return <p className="rounded-xl bg-paper p-4 text-sm text-muted">Semua bahan dari EClub sudah Anda pilih. Bahan baru (project selesai, kelas tuntas, sertifikat) akan muncul di sini otomatis.</p>;
  return (
    <div className="space-y-2.5">
      {err && <p className="text-sm text-danger">{err}</p>}
      {items.map((s) => {
        const k = `${s.source}:${s.source_id}`;
        const lines = bullets(s.description);
        return (
          <div key={k} className="rounded-2xl border border-line bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-xl">{s.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-gold">
                  {s.origin} → {sectionOf(s.section).label}
                </p>
                <p className="font-bold text-heading">
                  {s.title}
                  {s.org && <span className="font-medium text-muted"> · {s.org}</span>}
                </p>
                <p className="text-xs text-muted">
                  {dateRange(s) || "Tanpa tanggal"}
                  {s.start_date && duration(s, today()) ? ` · ${duration(s, today())}` : ""}
                </p>
                {lines.length > 0 && (
                  <button type="button" onClick={() => setOpen(open === k ? null : k)} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brand">
                    {open === k ? "Tutup" : `Lihat narasi (${lines.length} poin)`} <ChevronDown className={`h-3.5 w-3.5 transition ${open === k ? "rotate-180" : ""}`} />
                  </button>
                )}
                {open === k && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
                    {lines.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={pending} onClick={() => pick(s, true)} className="btn-primary flex-1 py-2">
                {busy === k && pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Masukkan ke CV
              </button>
              <button type="button" disabled={pending} onClick={() => pick(s, false)} className="btn-ghost py-2">
                Lewati
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Data utama: judul profesi, ringkasan, kontak, keahlian, bahasa    */
/* ------------------------------------------------------------------ */

export function CvProfileForm({ p, ideas, ideasFrom, ai }: { p: CvProfile; ideas: string[]; ideasFrom: string[]; ai: AiMode }) {
  const [state, action] = useActionState(saveCvProfile, undefined);
  const [headline, setHeadline] = useState(p.headline ?? "");
  const [summary, setSummary] = useState(p.summary ?? "");
  const [skills, setSkills] = useState(p.skills.join(", "));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ error: string; topup?: boolean } | null>(null);
  const [note, setNote] = useState(false);
  const [pending, start] = useTransition();
  useEffect(() => setSkills(p.skills.join(", ")), [p.skills]);
  const words = summary.trim().split(/\s+/).filter(Boolean).length;
  const write = async () => {
    setBusy(true);
    setErr(null);
    const r = await callAi({ task: "summary" });
    setBusy(false);
    if (!r.ok) return setErr(r);
    if (r.data.headline) setHeadline(String(r.data.headline));
    if (r.data.summary) setSummary(String(r.data.summary));
    setNote(true);
  };
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="headline">Judul profesi</label>
        <input id="headline" name="headline" value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={120} className="input" placeholder="Contoh: Admin Keuangan | Pemilik Usaha Kuliner" />
      </div>
      <div>
        <div className="flex items-center justify-between gap-2">
          <label className="label" htmlFor="summary">Ringkasan profil</label>
          <span className={`text-[11px] ${words >= 30 && words <= 120 ? "text-success" : "text-muted"}`}>{words} kata (ideal 30–120)</span>
        </div>
        <textarea id="summary" name="summary" value={summary} onChange={(e) => setSummary(e.target.value)} rows={4} maxLength={1500} className="input" placeholder="3–4 kalimat: siapa Anda, keahlian utama beserta buktinya, dan arah yang ingin Anda tuju." />
        <div className="mt-1.5">
          {ai === "pro" ? (
            <button type="button" onClick={write} disabled={busy} className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline disabled:opacity-60">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-gold" />} {busy ? "AI sedang menulis…" : "Tulis judul & ringkasan dengan AI"}
            </button>
          ) : ai === "upsell" ? (
            <ProLink what="Tulis ringkasan" />
          ) : null}
          {note && <p className="mt-1 text-xs text-muted">Tulisan AI sudah diisi di atas. Baca dulu, ubah bila perlu, lalu tekan Simpan.</p>}
          <AiError err={err} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="phone">Nomor HP</label>
          <input id="phone" name="phone" defaultValue={p.phone ?? ""} maxLength={30} className="input" placeholder="+62 812 3456 7890" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" defaultValue={p.email ?? ""} maxLength={120} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="city">Kota domisili</label>
          <input id="city" name="city" defaultValue={p.city ?? ""} maxLength={80} className="input" placeholder="Yogyakarta" />
        </div>
        <div>
          <label className="label" htmlFor="links">LinkedIn / portofolio (opsional)</label>
          <input id="links" name="links" defaultValue={p.links ?? ""} maxLength={300} className="input" placeholder="linkedin.com/in/nama" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="skills">Keahlian (pisahkan dengan koma)</label>
        <textarea id="skills" name="skills" value={skills} onChange={(e) => setSkills(e.target.value)} rows={2} className="input" placeholder="Komunikasi, Microsoft Excel, Pemasaran digital, …" />
        {ideas.length > 0 && (
          <div className="mt-2">
            <p className="text-[11px] text-muted">Ide dari {ideasFrom.length ? ideasFrom.join(", ") : "aktivitas Anda"}. Ketuk untuk menambah:</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ideas.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={pending}
                  onClick={() => start(async () => void (await addSkill(s)))}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2.5 py-1 text-xs font-medium text-heading hover:border-gold"
                >
                  <Plus className="h-3 w-3" /> {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div>
        <label className="label" htmlFor="languages">Bahasa (pisahkan dengan koma)</label>
        <input id="languages" name="languages" defaultValue={p.languages.join(", ")} className="input" placeholder="Bahasa Indonesia, Bahasa Inggris (menengah)" />
      </div>
      <FormMessage state={state} />
      <SubmitButton>Simpan data CV</SubmitButton>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Isi CV per bagian                                                 */
/* ------------------------------------------------------------------ */

function EntryForm({ e, section, ai, onDone }: { e?: CvEntry; section: CvSection; ai: AiMode; onDone: () => void }) {
  const [state, action] = useActionState(saveEntry, undefined);
  const meta = sectionOf(section);
  const [current, setCurrent] = useState(e?.is_current ?? false);
  const [desc, setDesc] = useState(e?.description ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ error: string; topup?: boolean } | null>(null);
  const done = useRef(false);
  useEffect(() => {
    if (state?.message && !done.current) {
      done.current = true;
      onDone();
    }
  }, [state, onDone]);
  const polish = async () => {
    if (!e) return;
    setBusy(true);
    setErr(null);
    const r = await callAi({ task: "entry", id: e.id, draft: desc });
    setBusy(false);
    if (!r.ok) return setErr(r);
    if (r.data.description) setDesc(String(r.data.description));
  };
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-gold/40 bg-gold-soft/30 p-4">
      {e && <input type="hidden" name="id" value={e.id} />}
      <input type="hidden" name="section" value={section} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">{meta.titleLabel}</label>
          <input name="title" defaultValue={e?.title ?? ""} required maxLength={120} className="input" placeholder={meta.titleEx} />
        </div>
        <div>
          <label className="label">{meta.orgLabel}</label>
          <input name="org" defaultValue={e?.org ?? ""} maxLength={120} className="input" placeholder={meta.orgEx} />
        </div>
        <div>
          <label className="label">Mulai</label>
          <input name="start" type="month" defaultValue={e?.start_date?.slice(0, 7) ?? ""} className="input" />
        </div>
        <div>
          <label className="label">Selesai</label>
          <input name="end" type="month" defaultValue={e?.end_date?.slice(0, 7) ?? ""} disabled={current} className="input disabled:opacity-50" />
          <label className="mt-1.5 flex items-center gap-2 text-xs text-ink">
            <input type="checkbox" name="is_current" checked={current} onChange={(x) => setCurrent(x.target.checked)} /> Masih berjalan sampai sekarang
          </label>
        </div>
        <div className="sm:col-span-2">
          <label className="label">Lokasi (opsional)</label>
          <input name="location" defaultValue={e?.location ?? ""} maxLength={80} className="input" placeholder="Yogyakarta" />
        </div>
      </div>
      <div>
        <label className="label">Narasi capaian (satu poin per baris)</label>
        <textarea name="description" value={desc} onChange={(x) => setDesc(x.target.value)} rows={5} maxLength={2000} className="input" placeholder={"Memimpin tim 5 orang menyiapkan bazar UMKM.\nMenaikkan penjualan 30% dalam 3 bulan."} />
        <p className="mt-1 text-[11px] text-muted">Tips: awali dengan kata kerja (Memimpin, Menyusun, Meningkatkan) dan pakai angka.</p>
        {e && ai === "pro" && (
          <button type="button" onClick={polish} disabled={busy} className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline disabled:opacity-60">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-gold" />} {busy ? "AI sedang memoles…" : "Poles narasi dengan AI"}
          </button>
        )}
        {e && ai === "upsell" && (
          <div className="mt-1">
            <ProLink what="Poles narasi" />
          </div>
        )}
        <AiError err={err} />
      </div>
      <FormMessage state={state?.error ? state : undefined} />
      <div className="flex gap-2">
        <SubmitButton>Simpan</SubmitButton>
        <button type="button" onClick={onDone} className="btn-ghost">
          Batal
        </button>
      </div>
    </form>
  );
}

function EntryRow({ e, ai, first, last }: { e: CvEntry; ai: AiMode; first: boolean; last: boolean }) {
  const [edit, setEdit] = useState(false);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const run = (fn: () => Promise<{ error?: string } | undefined>) =>
    start(async () => {
      const r = await fn();
      setMsg(r?.error ?? null);
    });
  if (edit) return <EntryForm e={e} section={e.section} ai={ai} onDone={() => setEdit(false)} />;
  const lines = bullets(e.description);
  return (
    <div className={`rounded-2xl border border-line bg-white p-4 ${pending ? "opacity-60" : ""}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-bold text-heading">
            {e.title}
            {e.org && <span className="font-medium text-muted"> · {e.org}</span>}
          </p>
          <p className="text-xs text-muted">
            {dateRange(e) || "Tanpa tanggal"}
            {e.start_date && duration(e, today()) ? ` · ${duration(e, today())}` : ""}
            {e.source !== "manual" && <span className="ml-1.5 rounded-full bg-paper px-2 py-0.5 text-[10px] font-semibold text-gold">dari EClub{e.auto_dates ? " · tanggal otomatis" : ""}</span>}
          </p>
          {lines.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
              {lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-1">
          <button type="button" aria-label="Naikkan" disabled={first || pending} onClick={() => run(() => moveEntry(e.id, -1))} className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-paper disabled:opacity-30">
            <ArrowUp className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Turunkan" disabled={last || pending} onClick={() => run(() => moveEntry(e.id, 1))} className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-paper disabled:opacity-30">
            <ArrowDown className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line pt-2.5 text-xs font-semibold">
        <button type="button" onClick={() => setEdit(true)} className="inline-flex items-center gap-1 text-brand">
          <Pencil className="h-3.5 w-3.5" /> Ubah{ai === "pro" ? " / poles AI" : ""}
        </button>
        {e.source !== "manual" && (
          <button type="button" disabled={pending} onClick={() => run(() => refreshEntry(e.id))} className="inline-flex items-center gap-1 text-heading">
            <RefreshCw className="h-3.5 w-3.5" /> Susun ulang dari data terbaru
          </button>
        )}
        <button type="button" disabled={pending} onClick={async () => { if (e.source === "manual" && !(await askConfirm("Yakin hapus isian ini dari CV?"))) return; run(() => setIncluded(e.id, false)); }} className="inline-flex items-center gap-1 text-muted">
          {e.source === "manual" ? <X className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />} {e.source === "manual" ? "Hapus" : "Keluarkan dari CV"}
        </button>
      </div>
      {msg && <p className="mt-1.5 text-xs text-danger">{msg}</p>}
    </div>
  );
}

export function EntrySections({ entries, ai }: { entries: CvEntry[]; ai: AiMode }) {
  const [adding, setAdding] = useState<CvSection | null>(null);
  return (
    <div className="space-y-6">
      {SECTIONS.map((s) => {
        const list = entries.filter((e) => e.section === s.key);
        return (
          <section key={s.key}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="font-bold text-heading">
                {s.label} <span className="text-xs font-medium text-muted">({list.length})</span>
              </h3>
              {adding !== s.key && (
                <button type="button" onClick={() => setAdding(s.key)} className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
                  <Plus className="h-3.5 w-3.5" /> {s.add}
                </button>
              )}
            </div>
            <div className="space-y-2.5">
              {list.map((e, i) => (
                <EntryRow key={e.id} e={e} ai={ai} first={i === 0} last={i === list.length - 1} />
              ))}
              {adding === s.key && <EntryForm section={s.key} ai={ai} onDone={() => setAdding(null)} />}
              {!list.length && adding !== s.key && <p className="rounded-xl border border-dashed border-line px-4 py-3 text-xs text-muted">Belum ada. Kosong pun tidak apa-apa: bagian kosong tidak ikut dicetak.</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Yang dilewati / dikeluarkan (bisa dikembalikan)                   */
/* ------------------------------------------------------------------ */

export function SkippedList({ items }: { items: CvEntry[] }) {
  const [pending, start] = useTransition();
  if (!items.length) return null;
  return (
    <details className="card p-5">
      <summary className="cursor-pointer text-sm font-semibold text-heading">Tidak dimasukkan ke CV ({items.length})</summary>
      <p className="mt-1 text-xs text-muted">Data ini tetap aman di EClub, hanya tidak tampil di CV.</p>
      <ul className="mt-3 divide-y divide-line">
        {items.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <span className="min-w-0">
              <b className="text-heading">{e.title}</b>
              {e.org && <span className="text-muted"> · {e.org}</span>}
              <span className="block text-xs text-muted">{sectionOf(e.section).label}</span>
            </span>
            <button type="button" disabled={pending} onClick={() => start(async () => void (await setIncluded(e.id, true)))} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand">
              <RotateCcw className="h-3.5 w-3.5" /> Masukkan
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Analisis AI (Pro AI)                                              */
/* ------------------------------------------------------------------ */

export function AiAnalysisCard({ initial, at, ai }: { initial: CvAiAnalysis | null; at: string | null; ai: AiMode }) {
  const [a, setA] = useState(initial);
  const [when, setWhen] = useState(at);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ error: string; topup?: boolean } | null>(null);
  if (ai === "off") return null;
  const run = async () => {
    setBusy(true);
    setErr(null);
    const r = await callAi({ task: "analysis" });
    setBusy(false);
    if (!r.ok) return setErr(r);
    setA(r.data.analysis as CvAiAnalysis);
    setWhen(String(r.data.at));
  };
  const block = (title: string, xs: string[] | undefined, tone: string) =>
    xs?.length ? (
      <div>
        <p className={`text-xs font-bold ${tone}`}>{title}</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink">
          {xs.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <section className="card p-5">
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-gold" />
        <h2 className="font-bold text-heading">Analisis CV oleh AI</h2>
      </div>
      {ai === "upsell" ? (
        <p className="mt-2 text-sm text-muted">
          Member Pro AI bisa meminta AI membaca seluruh CV: kelebihan dengan buktinya, kekurangan beserta cara mengembangkannya, perbaikan CV, dan posisi yang cocok. <ProLink what="Analisis CV" />
        </p>
      ) : (
        <>
          {a ? (
            <div className="mt-3 space-y-3">
              {block("Kelebihan", a.kekuatan, "text-success")}
              {block("Perlu dikembangkan", a.kembangkan, "text-brand")}
              {block("Perbaikan CV", a.saran_cv, "text-heading")}
              {block("Posisi / jalur yang cocok", a.posisi_cocok, "text-gold")}
              {when && <p className="text-[11px] text-muted">Dibuat {new Date(when).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}</p>}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted">AI membaca seluruh isi CV Anda lalu memberi kelebihan, kekurangan, perbaikan CV, dan posisi yang cocok.</p>
          )}
          <button type="button" onClick={run} disabled={busy} className="btn-ghost mt-3 w-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-gold" />} {busy ? "AI sedang membaca CV…" : a ? "Analisis ulang" : "Analisis CV saya"}
          </button>
          <AiError err={err} />
        </>
      )}
    </section>
  );
}
