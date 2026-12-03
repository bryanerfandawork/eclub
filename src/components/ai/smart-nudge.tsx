"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Loader2, Plus, Sparkles } from "lucide-react";
import { applyAiAction } from "@/app/actions/ai";
import type { Nudge } from "@/lib/ai-actions";

/** Pengingat cerdas Pro AI di atas Hari ini (dibuat sekali sehari). */
export function SmartNudge() {
  const [n, setN] = useState<Nudge | null | undefined>(undefined);
  const [st, setSt] = useState<Record<number, "busy" | "ok" | string>>({});
  useEffect(() => {
    fetch("/api/ai/nudge")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setN(j?.nudge ?? null))
      .catch(() => setN(null));
  }, []);
  if (n === null) return null;
  if (n === undefined)
    return (
      <div className="flex items-center gap-3 rounded-3xl border border-gold/40 bg-gold-soft/40 p-4 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-brand" /> Asisten sedang menyiapkan pengingat hari ini…
      </div>
    );
  const add = async (i: number, judul: string) => {
    setSt((s) => ({ ...s, [i]: "busy" }));
    const r = await applyAiAction({ type: "rencana", judul, tanggal: "", dream_id: "", emoji: "", teks: "" }).catch(() => ({ error: "Gagal." }));
    setSt((s) => ({ ...s, [i]: r.error ?? "ok" }));
  };
  return (
    <section className="animate-rise rounded-3xl border border-gold/40 bg-gradient-to-br from-gold-soft/70 to-white p-4 shadow-soft lg:p-5">
      <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-brand uppercase">
        <Sparkles className="h-3.5 w-3.5 text-gold" /> Pengingat cerdas
      </p>
      <p className="mt-1.5 text-[15px] font-semibold text-heading">{n.sapaan}</p>
      {n.poin.length > 0 && (
        <ul className="mt-3 space-y-2">
          {n.poin.map((p, i) => (
            <li key={i} className="flex items-start gap-2.5 rounded-2xl bg-white/80 p-3 text-sm text-ink">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
              <span className="flex-1">{p.teks}</span>
              {p.rencana &&
                (st[i] === "ok" ? (
                  <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-success">
                    <Check className="h-3.5 w-3.5" /> Masuk rencana
                  </span>
                ) : (
                  <button type="button" disabled={st[i] === "busy"} onClick={() => add(i, p.rencana)} title={p.rencana} className="flex shrink-0 items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-xs font-bold text-white disabled:opacity-60">
                    {st[i] === "busy" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />} Rencana
                  </button>
                ))}
            </li>
          ))}
        </ul>
      )}
      <Link href="/asisten?mode=jurnal" className="mt-3 inline-flex text-sm font-semibold text-brand">
        Ceritakan hari ini ke Asisten →
      </Link>
    </section>
  );
}
