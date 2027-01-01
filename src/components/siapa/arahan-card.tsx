"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Loader2, Plus, RotateCcw, Sparkles } from "lucide-react";
import { applyAiAction } from "@/app/actions/ai";
import { askConfirm } from "@/components/confirm";
import type { Arahan } from "@/lib/siapa";

const PART: Record<Arahan["hubungan"][number]["bagian"], [string, string]> = {
  diri: ["👤", "Diri Anda"],
  mimpi: ["🏁", "Mimpi"],
  bisnis: ["🚐", "Bisnis dan pekerjaan"],
  uang: ["💰", "Uang"],
  kegiatan: ["📅", "Kegiatan"],
};

/** Arahan pribadi Pro AI di Growth Compass: dibuat sekali, tersimpan, dan langkahnya bisa masuk ke Hari ini. */
export function ArahanCard({ ready, cost }: { /** Kelima tes sudah terisi. */ ready: boolean; cost: number }) {
  const [a, setA] = useState<Arahan | null>(null);
  const [at, setAt] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "idle" | "busy">("loading");
  const [err, setErr] = useState("");
  const [topup, setTopup] = useState(false);
  const [added, setAdded] = useState<Record<number, string>>({});

  useEffect(() => {
    fetch("/api/ai/arahan")
      .then((x) => (x.ok ? x.json() : null))
      .then((j) => {
        if (j?.arahan) setA(j.arahan);
        if (j?.at) setAt(j.at);
      })
      .catch(() => null)
      .finally(() => setState("idle"));
  }, []);

  const make = async () => {
    if (a && !(await askConfirm(`Buat arahan baru? Arahan lama akan diganti, dan memakai ${cost} kredit AI.`, "Buat baru"))) return;
    setState("busy");
    setErr("");
    const x = await fetch("/api/ai/arahan", { method: "POST" }).catch(() => null);
    const j = ((await x?.json().catch(() => null)) ?? {}) as { arahan?: Arahan; at?: string; error?: string; topup?: boolean };
    setTopup(!!j.topup);
    if (j.arahan) {
      setA(j.arahan);
      setAt(j.at ?? null);
      setAdded({});
    } else setErr(j.error ?? "Belum berhasil. Coba lagi.");
    setState("idle");
  };
  // Langkah minggu ke-2 dan seterusnya dijadwalkan 7 hari kemudian, supaya hari ini tidak penuh.
  const day = (i: number) => new Date(Date.now() + i * 7 * 86_400_000);
  const where = (i: number) => (i === 0 ? "Hari ini" : `rencana ${day(i).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "long" })}`);
  const add = async (i: number, judul: string) => {
    setAdded((m) => ({ ...m, [i]: "busy" }));
    const r = await applyAiAction({ type: "rencana", judul, tanggal: day(i).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }), dream_id: "", emoji: "", teks: "" }).catch(() => ({ error: "Gagal. Coba lagi." }));
    setAdded((m) => ({ ...m, [i]: r.error ?? "ok" }));
  };

  return (
    <section id="arahan" className="mt-5 scroll-mt-20 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-deep to-brand text-white shadow-lift">
      <div className="p-5 lg:p-6">
        <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-gold uppercase"><Sparkles className="h-3.5 w-3.5" /> Arahan pribadi · Pro AI</p>
        {state === "loading" ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-white/80"><Loader2 className="h-4 w-4 animate-spin" /> Memuat…</p>
        ) : a ? (
          <p className="mt-2 text-lg leading-relaxed font-semibold">{a.siapa}</p>
        ) : (
          <>
            <p className="mt-2 text-lg font-bold">Semua tentang Anda, disatukan menjadi satu arah</p>
            <p className="mt-1 text-[15px] leading-relaxed text-white/85">AI membaca kelima tes, mimpi, bisnis, keuangan, dan kegiatan Anda. Lalu menyusun langkah untuk 4 minggu.</p>
            {ready ? (
              <button type="button" onClick={make} disabled={state === "busy"} className="btn-gold mt-4 w-full">
                {state === "busy" ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyusun, sekitar 1 menit…</> : `Buat arahan saya (${cost} kredit AI)`}
              </button>
            ) : (
              <p className="mt-3 rounded-2xl bg-white/10 p-3 text-sm">Terbuka setelah kelima tes terisi.</p>
            )}
          </>
        )}
        {err && (
          <p className="mt-3 rounded-xl bg-white/10 px-3 py-2 text-sm" role="alert">
            {err} {topup && <Link href="/beli/kredit" className="font-bold text-gold underline">Tambah Kredit AI</Link>}
          </p>
        )}
      </div>
      {a && (
        <div className="space-y-5 bg-white p-5 text-ink lg:p-6">
          <div className="rounded-2xl bg-gold-soft p-4">
            <p className="font-bold text-heading">🎯 Dahulukan bulan ini</p>
            <p className="mt-1 text-[15px] leading-relaxed">{a.utama}</p>
          </div>
          <dl className="divide-y divide-line">
            {a.hubungan.map((h) => (
              <div key={h.bagian} className="flex gap-3 py-3">
                <span className="text-xl" aria-hidden>{PART[h.bagian]?.[0]}</span>
                <div className="min-w-0">
                  <dt className="font-bold text-heading">{PART[h.bagian]?.[1]}</dt>
                  <dd className="text-[15px] leading-relaxed">{h.isi}</dd>
                </div>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="font-bold text-heading">Langkah 4 minggu</h3>
            <ol className="mt-2 space-y-2">
              {a.minggu.map((m, i) => (
                <li key={i} className="rounded-2xl border border-line p-4">
                  <p className="text-xs text-muted">Minggu {i + 1}</p>
                  <p className="font-bold text-heading">{m.judul}</p>
                  <p className="mt-0.5 text-[15px] leading-relaxed">{m.alasan}</p>
                  {added[i] === "ok" ? (
                    <p className="mt-2 flex min-h-11 items-center gap-1 text-sm font-bold text-success"><Check className="h-4 w-4" /> Masuk ke {where(i)}</p>
                  ) : (
                    <button type="button" disabled={added[i] === "busy"} onClick={() => add(i, m.rencana)} className="mt-2 flex min-h-11 w-full items-center gap-2 rounded-xl bg-paper px-3 py-2 text-left text-sm font-semibold text-brand">
                      {added[i] === "busy" ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Plus className="h-4 w-4 shrink-0" />} <span>Masukkan ke {where(i)}: {m.rencana}</span>
                    </button>
                  )}
                  {added[i] && added[i] !== "ok" && added[i] !== "busy" && <p className="mt-1 text-sm text-danger">{added[i]}</p>}
                </li>
              ))}
            </ol>
          </div>
          <p className="text-[15px] leading-relaxed"><b className="text-heading">❤️ Jangan dikorbankan:</b> {a.jaga}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
            <span>{at ? `Dibuat ${new Date(at).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric" })}` : ""}</span>
            {ready && (
              <button type="button" onClick={make} disabled={state === "busy"} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand">
                {state === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Buat ulang
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
