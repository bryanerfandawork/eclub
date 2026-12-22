"use client";

import Link from "next/link";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "@/components/toast";
import type { DreamAi } from "@/lib/dream-pace-server";

/** Saran langkah Pro AI untuk satu mimpi (kuota Coach). */
export function DreamAdvice({ id, saved, access }: { id: string; saved: DreamAi | null; access: "on" | "locked" | "off" }) {
  const [r, setR] = useState(saved);
  const [busy, setBusy] = useState(false);
  if (!r && access !== "on")
    return access === "off" ? null : (
      <Link href="/fitur-plus" className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-gold/60 px-3 py-2.5 text-sm text-heading">
        <Sparkles className="h-4 w-4 shrink-0 text-gold" />
        <span className="flex-1">Saran langkah pribadi dari AI</span>
        <b className="text-brand">Pro AI ›</b>
      </Link>
    );
  const ask = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/ai/mimpi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const j = (await res.json()) as { ai?: DreamAi; error?: string };
      if (!res.ok || !j.ai) toast(j.error ?? "Saran AI belum berhasil dibuat.", "error");
      else setR(j.ai);
    } catch {
      toast("Koneksi terputus. Coba lagi.", "error");
    }
    setBusy(false);
  };
  return (
    <div className="mt-4 rounded-2xl border border-gold/50 bg-gold-soft/30 p-4 text-sm">
      <p className="flex items-center gap-1.5 font-bold text-heading">
        <Sparkles className="h-4 w-4 text-gold" /> Saran AI untuk mimpi ini
      </p>
      {r ? (
        <>
          <p className="mt-1 text-ink">{r.ringkasan}</p>
          <ul className="mt-2 space-y-1.5">
            {r.langkah.map((l) => (
              <li key={l.judul} className="rounded-xl bg-white/80 px-3 py-2">
                <b className="text-heading">{l.judul}</b> <span className="text-xs font-semibold text-gold">· {l.kapan}</span>
                <span className="block text-muted">{l.alasan}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-1 text-muted">AI membaca karakter, keuangan, dan kondisi Anda saat ini, lalu menyusun langkah khusus.</p>
      )}
      {access === "on" && (
        <button type="button" data-no-busy disabled={busy} onClick={ask} className={r ? "mt-2 text-xs font-semibold text-brand disabled:opacity-50" : "mt-3 rounded-full bg-brand px-4 py-2 font-semibold text-white disabled:opacity-50"}>
          {busy ? "Menyusun saran…" : r ? "Perbarui saran (pakai kredit AI)" : "Buat saran AI"}
        </button>
      )}
    </div>
  );
}
