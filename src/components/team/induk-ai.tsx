"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Sparkles } from "lucide-react";
import type { TeamAi } from "@/app/api/ai/tim/route";

/** Saran AI untuk pimpinan (Pro AI): tim mana yang perlu dibantu minggu ini. */
export function TeamAiCard({ ws, pro: proHint }: { ws: string; pro: boolean }) {
  const [a, setA] = useState<TeamAi | null>(null);
  const [state, setState] = useState<"loading" | "idle" | "busy" | "off">("loading");
  const [pro, setPro] = useState(proHint);
  const [err, setErr] = useState("");
  const [topup, setTopup] = useState(false);
  useEffect(() => {
    fetch(`/api/ai/tim?ws=${ws}`)
      .then((x) => (x.ok ? x.json() : null))
      .then((j) => {
        if (!j?.configured) return setState("off");
        setPro(j.pro !== false);
        if (j.analysis) setA(j.analysis);
        setState("idle");
      })
      .catch(() => setState("idle"));
  }, [ws]);
  if (state === "off") return null;
  const make = async () => {
    setState("busy");
    setErr("");
    const x = await fetch("/api/ai/tim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ws }) });
    const j = (await x.json().catch(() => ({}))) as { analysis?: TeamAi; error?: string; topup?: boolean; pro?: boolean };
    if (j.pro === false) setPro(false);
    setTopup(!!j.topup);
    if (j.analysis) setA(j.analysis);
    else setErr(j.error ?? "Belum berhasil. Coba lagi.");
    setState("idle");
  };
  return (
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-deep to-brand p-5 text-white shadow-lift">
      <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-gold uppercase">
        <Sparkles className="h-3.5 w-3.5" /> Saran AI untuk pimpinan
      </p>
      {state === "loading" ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-white/70">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat…
        </p>
      ) : !pro ? (
        <>
          <p className="mt-2 font-bold">Tahu tim mana yang perlu dibantu, tanpa menebak</p>
          <p className="mt-1 text-sm text-white/80">Member Pro AI mendapat saran AI: tim yang paling perlu perhatian, langkah konkret minggu ini, dan siapa yang layak dipuji.</p>
          <Link href="/paket" className="btn-gold mt-4">
            Naik ke Pro AI
          </Link>
        </>
      ) : (
        <>
          {a && (
            <>
              <p className="mt-2 text-sm text-white/90">{a.ringkasan}</p>
              {a.bantu.length > 0 && (
                <ol className="mt-3 space-y-2">
                  {a.bantu.map((b, i) => (
                    <li key={i} className="rounded-2xl bg-white p-3 text-heading">
                      <p className="text-sm font-bold">🚩 {b.tim}</p>
                      <p className="mt-0.5 text-xs text-muted">{b.alasan}</p>
                      <p className="mt-1 text-sm">👉 {b.langkah}</p>
                    </li>
                  ))}
                </ol>
              )}
              {a.apresiasi && <p className="mt-3 rounded-2xl bg-white/10 p-3 text-sm">🌟 {a.apresiasi}</p>}
            </>
          )}
          <button type="button" onClick={make} disabled={state === "busy"} className="btn-gold mt-4 w-full disabled:opacity-70">
            {state === "busy" ? "AI sedang membaca…" : a ? "Perbarui saran" : "Minta saran AI"}
          </button>
          {err && (
            <p className="mt-2 text-xs text-gold">
              {err} {topup && <Link href="/paket#kredit" className="font-semibold underline">Tambah Kredit AI</Link>}
            </p>
          )}
        </>
      )}
    </section>
  );
}
