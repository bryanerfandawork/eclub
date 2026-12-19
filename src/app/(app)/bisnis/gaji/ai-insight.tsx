"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Sparkles } from "lucide-react";

/** Insight AI tren biaya gaji (Pro AI). Akun lain melihat tawarannya. */
export function PayAiInsight({ pro }: { pro: boolean }) {
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!pro)
    return (
      <p className="text-sm text-muted">
        <Sparkles className="inline h-4 w-4 text-gold" /> Pro AI membaca tren biaya gaji dibanding omzet lalu memberi saran. <Link href="/paket" className="font-semibold text-brand">Lihat Pro AI</Link>
      </p>
    );
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          const r = await fetch("/api/ai/gaji", { method: "POST" }).then((x) => x.json()).catch(() => ({ error: "Gagal terhubung." }));
          setBusy(false);
          if (r.error) setErr(r.error);
          else setText(r.text);
        }}
        className="btn-gold text-sm"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Insight AI biaya gaji
      </button>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      {text && <p className="mt-3 whitespace-pre-line rounded-xl bg-gold-soft p-3 text-sm text-heading">{text}</p>}
    </div>
  );
}
