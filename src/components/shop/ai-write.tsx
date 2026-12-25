"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Lock, Sparkles, Undo2 } from "lucide-react";

export type AiState = "on" | "locked" | "off";

/** Tombol "Bantu tulis dengan AI" (Pro AI, 1 kredit). Paket lain melihat tombolnya terkunci. Hasil hanya mengisi kotak, belum tersimpan. */
export function AiWrite({ ai, kind, text, extra, onText }: { ai: AiState; kind: "about" | "post" | "reply"; text: string; extra?: string; onText: (t: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [before, setBefore] = useState<string | null>(null);
  if (ai === "off") return null;
  if (ai === "locked")
    return (
      <Link href="/paket" className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand"><Lock className="h-3.5 w-3.5" /> Bantu tulis dengan AI · Pro AI</Link>
    );
  const run = async () => {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/ai/toko", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, text, extra }) }).catch(() => null);
    const j = ((await r?.json().catch(() => null)) ?? { error: "Koneksi terputus. Coba lagi." }) as { text?: string; error?: string };
    if (j.text) {
      setBefore(text);
      onText(j.text);
    } else setErr(j.error ?? "Belum berhasil. Coba lagi.");
    setBusy(false);
  };
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
      <button type="button" onClick={run} disabled={busy} className="flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1.5 font-bold text-brand-deep disabled:opacity-60">
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-gold" />} {text.trim() && kind !== "reply" ? "Rapikan dengan AI" : "Bantu tulis dengan AI"}
      </button>
      {before !== null && !busy && <button type="button" onClick={() => { onText(before); setBefore(null); }} className="flex items-center gap-1 font-semibold text-muted hover:text-heading"><Undo2 className="h-3.5 w-3.5" /> Kembalikan tulisan saya</button>}
      {before !== null && !busy && <span className="text-muted">Periksa dulu sebelum disimpan.</span>}
      {err && <span className="text-danger">{err}</span>}
    </div>
  );
}
