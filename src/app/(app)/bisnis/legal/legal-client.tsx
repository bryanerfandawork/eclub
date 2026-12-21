"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, ExternalLink, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { useActionState } from "@/lib/action-state";
import { saveLegal, togglePermit } from "@/app/actions/bisnis-terhubung";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { LEGAL_FORMS, type Permit, type PermitState } from "@/lib/biz-connect";
import type { LegalAi } from "@/app/api/ai/legal/route";

export function LegalForm({ form, year, rate }: { form: string; year: number | null; rate: number | null }) {
  const [state, action] = useActionState(saveLegal, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3 sm:items-end">
      <label className="text-xs sm:col-span-3">Bentuk usaha
        <select name="legal_form" defaultValue={form} className="input mt-1">{LEGAL_FORMS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select>
      </label>
      <label className="text-xs">Terdaftar sejak (tahun)<input name="legal_year" inputMode="numeric" defaultValue={year ?? ""} placeholder="2024" className="input mt-1" /></label>
      <label className="text-xs">Tarif sendiri (% omzet, opsional)<input name="tax_rate" inputMode="decimal" defaultValue={rate ?? ""} placeholder="kosongkan = otomatis" className="input mt-1" /></label>
      <SubmitButton className="btn-primary">Simpan</SubmitButton>
      <div className="sm:col-span-3"><FormMessage state={state} /></div>
    </form>
  );
}

export function PermitList({ permits, state }: { permits: Permit[]; state: PermitState }) {
  const [s, setS] = useState(state);
  const [busy, start] = useTransition();
  const [err, setErr] = useState("");
  const done = permits.filter((p) => s[p.key]?.done).length;
  const flip = (p: Permit) => {
    const next = !s[p.key]?.done;
    setS((x) => ({ ...x, [p.key]: { ...x[p.key], done: next } }));
    start(async () => {
      const r = await togglePermit({ key: p.key, done: next }).catch(() => ({ error: "Gagal menyimpan." }));
      if (r.error) {
        setErr(r.error);
        setS((x) => ({ ...x, [p.key]: { ...x[p.key], done: !next } }));
      }
    });
  };
  return (
    <>
      <div className="mt-2 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper"><div className="h-full rounded-full bg-success" style={{ width: `${(done / Math.max(1, permits.length)) * 100}%` }} /></div>
        <span className="text-xs font-bold text-heading">{done}/{permits.length}</span>
        {busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted" />}
      </div>
      {err && <p className="mt-2 text-xs text-danger">{err}</p>}
      <ul className="mt-3 divide-y divide-line">
        {permits.map((p) => {
          const ok = !!s[p.key]?.done;
          return (
            <li key={p.key} className="flex items-start gap-3 py-3">
              <button type="button" onClick={() => flip(p)} className="mt-0.5 shrink-0" aria-label={ok ? "Tandai belum" : "Tandai sudah punya"}>
                {ok ? <CheckCircle2 className="h-5 w-5 text-success" /> : <Circle className="h-5 w-5 text-muted" />}
              </button>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${ok ? "text-muted line-through" : "text-heading"}`}>
                  {p.name}{" "}
                  <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold no-underline ${p.must === "wajib" ? "bg-brand text-white" : p.must === "bila" ? "bg-gold-soft text-brand-deep" : "bg-paper text-muted"}`}>{p.must === "wajib" ? "Wajib" : p.must === "bila" ? "Bila produknya termasuk" : "Disarankan"}</span>
                </p>
                <p className="mt-0.5 text-xs text-muted">{p.why} · {p.who}</p>
              </div>
              {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-xs font-semibold text-brand"><ExternalLink className="inline h-3.5 w-3.5" /> Urus</a>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function LegalAiCard() {
  const [a, setA] = useState<LegalAi | null>(null);
  const [st, setSt] = useState<"loading" | "idle" | "busy" | "off">("loading");
  const [pro, setPro] = useState(true);
  const [err, setErr] = useState("");
  useEffect(() => {
    fetch("/api/ai/legal")
      .then((x) => (x.ok ? x.json() : null))
      .then((j) => {
        if (!j?.configured) return setSt("off");
        setPro(j.pro !== false);
        if (j.analysis) setA(j.analysis);
        setSt("idle");
      })
      .catch(() => setSt("idle"));
  }, []);
  if (st === "off") return null;
  const make = async () => {
    setSt("busy");
    setErr("");
    const x = await fetch("/api/ai/legal", { method: "POST" });
    const j = (await x.json().catch(() => ({}))) as { analysis?: LegalAi; error?: string; pro?: boolean };
    if (j.pro === false) setPro(false);
    if (j.analysis) setA(j.analysis);
    else setErr(j.error ?? "Belum berhasil. Coba lagi.");
    setSt("idle");
  };
  return (
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-deep to-brand p-5 text-white shadow-lift lg:p-6">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-gold"><Sparkles className="h-3.5 w-3.5" /> Analisa kelayakan & izin · Pro AI</p>
      {st === "loading" ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-white/70"><Loader2 className="h-4 w-4 animate-spin" /> Memuat…</p>
      ) : !pro ? (
        <>
          <p className="mt-2 text-lg font-bold">Apakah usaha Anda siap dipasarkan lebih luas?</p>
          <p className="mt-1 text-sm text-white/80">AI membaca produk, angka usaha, dan izin yang sudah dimiliki, lalu memberi skor kesiapan, risiko, daftar izin yang perlu diurus beserta caranya.</p>
          <Link href="/paket" className="btn-gold mt-4">Naik ke Pro AI</Link>
        </>
      ) : a ? (
        <>
          <div className="mt-2 flex items-center gap-3">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-2xl font-extrabold text-brand">{a.skor}</span>
            <p className="text-sm text-white/90">{a.kesimpulan}</p>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-white/10 p-3"><p className="text-xs font-bold text-gold">Sudah mendukung</p><ul className="mt-1 space-y-1 text-sm">{a.kekuatan.map((k) => <li key={k}>✓ {k}</li>)}</ul></div>
            <div className="rounded-2xl bg-white/10 p-3"><p className="text-xs font-bold text-gold">Risiko</p><ul className="mt-1 space-y-1 text-sm">{a.risiko.map((k) => <li key={k}>• {k}</li>)}</ul></div>
          </div>
          {a.izin.length > 0 && (
            <ol className="mt-4 space-y-2">
              {a.izin.map((z, i) => (
                <li key={i} className="rounded-2xl bg-white p-3 text-heading">
                  <p className="flex items-center gap-1.5 font-bold"><ShieldCheck className="h-4 w-4 text-gold" /> {z.nama}</p>
                  <p className="mt-0.5 text-sm text-muted">{z.kenapa}</p>
                  <p className="mt-1 text-sm">{z.langkah}</p>
                  <p className="mt-1 text-xs font-semibold text-brand">Biaya: {z.perkiraan_biaya}</p>
                </li>
              ))}
            </ol>
          )}
          {a.langkah.length > 0 && <ul className="mt-3 space-y-1 text-sm">{a.langkah.map((l, i) => <li key={i}>{i + 1}. {l}</li>)}</ul>}
          <p className="mt-3 text-[11px] text-white/60">Usulan AI, bukan nasihat hukum resmi. Cek ke instansi terkait.</p>
          <button type="button" onClick={make} disabled={st === "busy"} className="mt-2 text-xs font-semibold text-white/70 underline">{st === "busy" ? "Menganalisa ulang…" : "Analisa ulang (pakai kredit AI)"}</button>
        </>
      ) : (
        <>
          <p className="mt-2 text-lg font-bold">Biar AI menilai kesiapan usaha Anda</p>
          <p className="mt-1 text-sm text-white/80">Skor kesiapan, risiko, dan izin yang perlu diurus sesuai produk Anda.</p>
          <button type="button" onClick={make} disabled={st === "busy"} className="btn-gold mt-4">{st === "busy" ? <><Loader2 className="h-4 w-4 animate-spin" /> Menganalisa…</> : <><Sparkles className="h-4 w-4" /> Analisa usaha saya</>}</button>
        </>
      )}
      {err && <p className="mt-3 rounded-xl bg-white/15 px-3 py-2 text-sm">{err}</p>}
    </section>
  );
}
