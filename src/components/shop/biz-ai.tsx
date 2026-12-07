"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Loader2, Plus, Sparkles, Target } from "lucide-react";
import { applyAiAction } from "@/app/actions/ai";
import type { BizAi } from "@/app/api/ai/bisnis/route";

/** Analisis Bisnis AI (Pro AI): membaca laporan usaha lalu memberi 3 strategi yang bisa jadi rencana. */
export function BizAiCard({ period, label }: { period: string; label: string }) {
  const [a, setA] = useState<BizAi | null>(null);
  const [state, setState] = useState<"loading" | "idle" | "busy" | "off">("loading");
  const [pro, setPro] = useState(true);
  const [err, setErr] = useState("");
  const [topup, setTopup] = useState(false);
  const [added, setAdded] = useState<Record<number, "busy" | "ok" | string>>({});
  useEffect(() => {
    setA(null);
    setState("loading");
    fetch(`/api/ai/bisnis?p=${encodeURIComponent(period)}`)
      .then((x) => (x.ok ? x.json() : null))
      .then((j) => {
        if (!j?.configured) return setState("off");
        setPro(j.pro !== false);
        if (j.analysis) setA(j.analysis);
        setState("idle");
      })
      .catch(() => setState("idle"));
  }, [period]);
  if (state === "off") return null;
  const make = async () => {
    setState("busy");
    setErr("");
    const x = await fetch("/api/ai/bisnis", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ p: period }) });
    const j = (await x.json().catch(() => ({}))) as { analysis?: BizAi; error?: string; topup?: boolean; pro?: boolean };
    if (j.pro === false) setPro(false);
    setTopup(!!j.topup);
    if (j.analysis) setA(j.analysis);
    else setErr(j.error ?? "Belum berhasil. Coba lagi.");
    setState("idle");
  };
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const add = async (i: number, judul: string) => {
    setAdded((s) => ({ ...s, [i]: "busy" }));
    const res = await applyAiAction({ type: "rencana", judul, tanggal: tomorrow, dream_id: "", emoji: "", teks: "" }).catch(() => ({ error: "Gagal." }));
    setAdded((s) => ({ ...s, [i]: res.error ?? "ok" }));
  };
  return (
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-deep to-brand text-white shadow-lift">
      <div className="p-5 lg:p-6">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-gold"><Sparkles className="h-3.5 w-3.5" /> Analisis Bisnis AI · {label}</p>
        {state === "loading" ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-white/70"><Loader2 className="h-4 w-4 animate-spin" /> Memuat…</p>
        ) : !pro ? (
          <>
            <p className="mt-2 text-lg font-bold">Biar AI membaca angka usaha Anda</p>
            <p className="mt-1 text-sm text-white/80">Member Pro AI mendapat analisis: apa yang sudah bagus, apa yang menggerus laba, dan 3 strategi berikutnya yang langsung bisa jadi rencana.</p>
            <Link href="/paket" className="btn-gold mt-4">Naik ke Pro AI</Link>
          </>
        ) : a ? (
          <>
            <p className="mt-2 text-lg font-bold">{a.judul}</p>
            <p className="mt-1 text-sm text-white/80">{a.ringkasan}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-xs font-bold text-gold">Sudah bagus</p>
                <ul className="mt-1 space-y-1 text-sm">{a.kekuatan.map((k) => <li key={k}>✓ {k}</li>)}</ul>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-xs font-bold text-gold">Perlu dibenahi</p>
                <ul className="mt-1 space-y-1 text-sm">{a.masalah.map((k) => <li key={k}>• {k}</li>)}</ul>
              </div>
            </div>
            <p className="mt-4 text-xs font-bold text-gold">3 strategi berikutnya</p>
            <ol className="mt-2 space-y-2">
              {a.strategi.map((s, i) => (
                <li key={i} className="rounded-2xl bg-white p-3 text-heading">
                  <p className="font-bold">{i + 1}. {s.judul}</p>
                  <p className="mt-0.5 text-sm text-muted">{s.alasan}</p>
                  <button type="button" disabled={!!added[i]} onClick={() => add(i, s.rencana)} className="mt-2 inline-flex items-center gap-1 rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-brand-deep disabled:opacity-70">
                    {added[i] === "busy" ? <Loader2 className="h-3 w-3 animate-spin" /> : added[i] === "ok" ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                    {added[i] === "ok" ? "Masuk rencana besok" : typeof added[i] === "string" && added[i] !== "busy" ? added[i] : `Jadikan rencana: ${s.rencana}`}
                  </button>
                </li>
              ))}
            </ol>
            {a.target && <p className="mt-3 flex items-start gap-2 rounded-2xl bg-gold/20 p-3 text-sm"><Target className="mt-0.5 h-4 w-4 shrink-0 text-gold" />{a.target}</p>}
            <button type="button" onClick={make} disabled={state === "busy"} className="mt-4 text-xs font-semibold text-white/70 underline">{state === "busy" ? "Menganalisis ulang…" : "Analisis ulang (pakai kredit AI)"}</button>
          </>
        ) : (
          <>
            <p className="mt-2 text-lg font-bold">Biar AI membaca angka usaha Anda</p>
            <p className="mt-1 text-sm text-white/80">AI membaca omzet, modal, laba per produk, pelanggan, dan stok, lalu memberi 3 strategi yang bisa langsung jadi rencana.</p>
            <button type="button" onClick={make} disabled={state === "busy"} className="btn-gold mt-4">
              {state === "busy" ? <><Loader2 className="h-4 w-4 animate-spin" /> Menganalisis…</> : <><Sparkles className="h-4 w-4" /> Analisis usaha saya</>}
            </button>
          </>
        )}
        {err && <p className="mt-3 rounded-xl bg-white/15 px-3 py-2 text-sm">{err} {topup && <Link href="/beli/kredit" className="font-bold text-gold underline">Tambah Kredit AI</Link>}</p>}
      </div>
    </section>
  );
}
