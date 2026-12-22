"use client";

import Link from "next/link";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "@/components/toast";
import type { ReviewAi } from "@/lib/challenge-review";

/** Ulasan Pro AI dari laporan & catatan tantangan ini (kuota Coach). Hanya dikirim saat tombolnya ditekan. */
export function ReviewAiBox({ id, saved, ai }: { id: string; saved: ReviewAi | null; ai: "on" | "locked" | "off" }) {
  const [r, setR] = useState(saved);
  const [busy, setBusy] = useState(false);
  if (ai === "off" && !r) return null;
  if (ai === "locked" && !r)
    return (
      <Link href="/fitur-plus" className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-gold/60 px-3 py-2.5 text-sm text-heading">
        <Sparkles className="h-4 w-4 shrink-0 text-gold" />
        <span className="flex-1">Ulasan pribadi dari AI</span>
        <b className="text-brand">Pro AI ›</b>
      </Link>
    );
  const ask = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/ai/tantangan/ulasan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const j = (await res.json()) as { ai?: ReviewAi; error?: string };
      if (!res.ok || !j.ai) toast(j.error ?? "Ulasan belum berhasil dibuat.", "error");
      else setR(j.ai);
    } catch {
      toast("Koneksi terputus. Coba lagi.", "error");
    }
    setBusy(false);
  };
  return (
    <div className="mt-4 rounded-2xl border border-gold/50 bg-gold-soft/30 p-4 text-sm">
      <p className="flex items-center gap-1.5 font-bold text-heading">
        <Sparkles className="h-4 w-4 text-gold" /> Ulasan AI untukmu
      </p>
      {r ? (
        <div className="mt-2 space-y-3">
          <p className="leading-relaxed text-ink">{r.ringkasan}</p>
          {r.kuat.length > 0 && <Points title="Yang sudah kuat" items={r.kuat} />}
          {r.dijaga.length > 0 && <Points title="Yang perlu dijaga" items={r.dijaga} />}
          <div>
            <b className="text-heading">Rencana untukmu</b>
            <ul className="mt-1.5 space-y-1.5">
              {r.rencana.map((x) => (
                <li key={x.judul} className="rounded-xl bg-white/80 px-3 py-2">
                  <b className="text-heading">{x.judul}</b> <span className="text-xs font-semibold text-gold">· {x.kapan}</span>
                  <span className="block text-muted">{x.alasan}</span>
                </li>
              ))}
            </ul>
          </div>
          {ai === "on" && (
            <button type="button" data-no-busy disabled={busy} onClick={ask} className="text-xs font-semibold text-brand disabled:opacity-50">
              {busy ? "Membaca laporanmu…" : "Perbarui ulasan (pakai kredit AI)"}
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="mt-1 text-muted">AI membaca laporan dan catatan tantangan ini, lalu menyusun ulasan dan rencana khusus untukmu.</p>
          <button type="button" data-no-busy disabled={busy} onClick={ask} className="mt-3 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? "Membaca laporanmu…" : "Buat ulasan AI"}
          </button>
        </>
      )}
    </div>
  );
}

const Points = ({ title, items }: { title: string; items: string[] }) => (
  <div>
    <b className="text-heading">{title}</b>
    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink">
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  </div>
);
