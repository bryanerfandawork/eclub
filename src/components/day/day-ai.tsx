"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { savePicks } from "@/app/actions/day-guide";
import { toast } from "@/components/toast";
import { PARTS, type DayAi, type DayChoice, type PartKey } from "@/lib/day-guide";

/** Pro AI: usulan 1 sampai 3 hal penting. Hanya dibuat saat diminta, dan baru berlaku setelah disetujui. */
export function DayAiCard({ saved, access, choices, best }: { saved: DayAi | null; access: "on" | "locked"; choices: DayChoice[]; best: { part: PartKey; pct: number; sessions: number } | null }) {
  const [ai, setAi] = useState(saved);
  const [err, setErr] = useState<{ text: string; topup?: boolean } | null>(null);
  const [load, setLoad] = useState(false);
  const [busy, go] = useTransition();
  const router = useRouter();
  if (access === "locked")
    return (
      <Link href="/paket" className="flex items-center gap-3 rounded-2xl border border-dashed border-gold/60 px-4 py-3 text-sm">
        <Sparkles className="h-5 w-5 shrink-0 text-gold" />
        <span className="min-w-0 flex-1 text-heading">AI memilihkan hal terpenting hari ini dan membaca kapan Anda paling fokus</span>
        <b className="shrink-0 text-xs text-brand">Pro AI ›</b>
      </Link>
    );
  const list = (ai?.penting ?? []).map((p) => ({ ...p, c: choices.find((c) => c.id === p.id) })).filter((p) => p.c);
  const ask = async () => {
    setLoad(true);
    setErr(null);
    const r = await fetch("/api/ai/hari", { method: "POST" }).then((x) => x.json()).catch(() => null);
    setLoad(false);
    if (r?.ai) setAi(r.ai);
    else setErr({ text: r?.error ?? "Tidak ada sambungan. Coba lagi.", topup: r?.topup });
  };
  return (
    <section className="card p-4">
      <h2 className="flex items-center gap-2 font-bold text-heading"><Sparkles className="h-5 w-5 text-gold" /> Usulan AI untuk hari ini</h2>
      {best && <p className="mt-2 rounded-xl bg-gold-soft/60 px-3 py-2 text-sm text-ink">{PARTS[best.part].emoji} Anda paling sering fokus di bagian <b>{PARTS[best.part].label.toLowerCase()}</b> ({best.pct}% waktu kerja tercatat, {best.sessions} sesi). Taruh yang tersulit di sana.</p>}
      {ai && <p className="mt-2 text-sm text-ink">{ai.pesan}</p>}
      {list.length > 0 && (
        <>
          <ol className="mt-2 space-y-2">
            {list.map((p, n) => (
              <li key={p.id} className="flex gap-3 text-sm"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-bold text-white">{n + 1}</span><span><b className="text-heading">{p.c!.title}</b><span className="block text-xs text-muted">{p.alasan}</span></span></li>
            ))}
          </ol>
          <button type="button" data-no-busy disabled={busy} className="btn-primary mt-3 w-full" onClick={() => go(async () => {
            const r = await savePicks(list.map((p) => p.id)).catch(() => ({ error: "Tidak ada sambungan. Coba lagi." }));
            if ("error" in r && r.error) return toast(r.error, "error");
            toast("Usulan dipakai ✓");
            router.refresh();
          })}>Pakai usulan ini</button>
        </>
      )}
      {err && <p className="mt-2 text-sm text-danger" role="alert">{err.text} {err.topup && <Link href="/paket" className="font-semibold text-brand underline">Tambah kredit</Link>}</p>}
      <button type="button" data-no-busy disabled={load || !choices.length} onClick={ask} className="btn-ghost mt-3 w-full">{load ? <><Loader2 className="h-4 w-4 animate-spin" /> Membaca hari Anda…</> : ai ? "Usulkan lagi (1 kredit)" : "Usulkan hal terpenting (1 kredit)"}</button>
    </section>
  );
}
