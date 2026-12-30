"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Sparkles } from "lucide-react";

/** Penjelasan laporan dengan bahasa sehari-hari (Pro AI). Akun lain melihat tawarannya. */
export function ReportAi({ pro, book, period }: { pro: boolean; book: string; period: string }) {
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!pro)
    return (
      <p className="mt-4 text-sm text-muted print:hidden">
        <Sparkles className="inline h-4 w-4 text-gold" /> Pro AI menjelaskan laporan ini dengan bahasa sehari-hari. <Link href="/paket" className="font-semibold text-brand">Lihat Pro AI</Link>
      </p>
    );
  return (
    <div className="mt-4">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          const r = await fetch("/api/ai/laporan", { method: "POST", body: JSON.stringify({ b: book, m: period }) }).then((x) => x.json()).catch(() => ({ error: "Gagal terhubung." }));
          setBusy(false);
          if (r.error) setErr(r.error);
          else setText(r.text);
        }}
        className="btn-gold w-full text-sm sm:w-auto print:hidden"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Jelaskan laporan ini
      </button>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      {text && <p className="mt-3 rounded-xl bg-gold-soft p-4 text-sm whitespace-pre-line text-heading">{text}</p>}
    </div>
  );
}
