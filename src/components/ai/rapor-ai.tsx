"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Loader2, Plus, Sparkles } from "lucide-react";
import { applyAiAction } from "@/app/actions/ai";
import { setFocus } from "@/app/actions/review";
import type { RaporAi } from "@/lib/ai-actions";

/** Rapor Mingguan AI (Pro AI): sekali per minggu, 3 saran yang bisa langsung jadi rencana besok. */
export function RaporAiCard() {
  const [r, setR] = useState<RaporAi | null>(null);
  const [state, setState] = useState<"loading" | "idle" | "busy">("loading");
  const [left, setLeft] = useState<number | null>(1);
  const [err, setErr] = useState("");
  const [topup, setTopup] = useState(false);
  const [focused, setFocused] = useState<number | "busy" | string | null>(null);
  const [added, setAdded] = useState<Record<number, "busy" | "ok" | string>>({});
  useEffect(() => {
    fetch("/api/ai/rapor")
      .then((x) => (x.ok ? x.json() : null))
      .then((j) => {
        if (j?.rapor) setR(j.rapor);
        if (j && "left" in j) setLeft(j.left);
      })
      .finally(() => setState("idle"));
  }, []);
  const make = async () => {
    setState("busy");
    setErr("");
    const x = await fetch("/api/ai/rapor", { method: "POST" });
    const j = (await x.json().catch(() => ({}))) as { rapor?: RaporAi; error?: string; topup?: boolean };
    setTopup(!!j.topup);
    if (j.rapor) setR(j.rapor);
    else setErr(j.error ?? "Belum berhasil. Coba lagi.");
    setState("idle");
  };
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const add = async (i: number, judul: string) => {
    setAdded((a) => ({ ...a, [i]: "busy" }));
    const res = await applyAiAction({ type: "rencana", judul, tanggal: tomorrow, dream_id: "", emoji: "", teks: "" }).catch(() => ({ error: "Gagal." }));
    setAdded((a) => ({ ...a, [i]: res.error ?? "ok" }));
  };

  const focus = async (i: number, judul: string) => {
    setFocused("busy");
    const res = await setFocus(judul).catch(() => ({ error: "Gagal. Coba lagi." }));
    setFocused(res && "error" in res && res.error ? res.error : i);
  };

  return (
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-deep to-brand text-white shadow-lift">
      <div className="p-5 lg:p-6">
        <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-gold uppercase">
          <Sparkles className="h-3.5 w-3.5" /> Rapor Mingguan AI
        </p>
        {state === "loading" ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-white/70">
            <Loader2 className="h-4 w-4 animate-spin" /> Memuat…
          </p>
        ) : r ? (
          <>
            <p className="mt-2 text-lg font-bold">{r.judul}</p>
            <p className="mt-1 text-sm text-white/80">{r.ringkasan}</p>
          </>
        ) : (
          <>
            <p className="mt-2 text-lg font-bold">Biar AI membaca minggu Anda</p>
            <p className="mt-1 text-sm text-white/75">Rencana, kebiasaan, syukur, dan keuangan 7 hari terakhir dirangkum jadi rapor, lengkap dengan 3 saran untuk minggu depan.</p>
            {err && (
              <p className="mt-2 rounded-xl bg-white/10 px-3 py-2 text-sm">
                {err}{" "}
                {topup && (
                  <Link href="/beli/kredit" className="font-bold text-gold underline">
                    Tambah Kredit AI
                  </Link>
                )}
              </p>
            )}
            <button type="button" onClick={make} disabled={state === "busy" || left === 0} className="btn-gold mt-4">
              {state === "busy" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Membaca minggu Anda…
                </>
              ) : left === 0 ? (
                "Sudah dibuat minggu ini"
              ) : (
                "Buat Rapor AI minggu ini"
              )}
            </button>
          </>
        )}
      </div>
      {r && (
        <div className="space-y-4 bg-white p-5 text-ink lg:p-6">
          {r.menang.length > 0 && (
            <div>
              <p className="text-xs font-bold tracking-wide text-success uppercase">🎉 Patut dirayakan</p>
              <ul className="mt-1.5 space-y-1 text-sm">
                {r.menang.map((x) => (
                  <li key={x}>• {x}</li>
                ))}
              </ul>
            </div>
          )}
          {r.perhatian.length > 0 && (
            <div>
              <p className="text-xs font-bold tracking-wide text-danger uppercase">🔎 Perlu perhatian</p>
              <ul className="mt-1.5 space-y-1 text-sm">
                {r.perhatian.map((x) => (
                  <li key={x}>• {x}</li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <p className="text-xs font-bold tracking-wide text-brand uppercase">🧭 3 saran minggu depan</p>
            <div className="mt-2 space-y-2">
              {r.saran.map((s, i) => (
                <div key={i} className="rounded-2xl border border-line p-3">
                  <p className="text-sm font-bold text-heading">{s.judul}</p>
                  <p className="mt-0.5 text-sm text-muted">{s.alasan}</p>
                  {s.rencana &&
                    (added[i] === "ok" ? (
                      <p className="mt-2 flex items-center gap-1 text-xs font-bold text-success">
                        <Check className="h-3.5 w-3.5" /> Masuk rencana besok
                      </p>
                    ) : (
                      <button type="button" disabled={added[i] === "busy"} onClick={() => add(i, s.rencana)} className="mt-2 flex items-center gap-1 rounded-full bg-brand/5 px-3 py-1.5 text-xs font-bold text-brand ring-1 ring-brand/20">
                        {added[i] === "busy" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />} {s.rencana}
                      </button>
                    ))}
                  {focused === i ? (
                    <p className="mt-2 flex items-center gap-1 text-xs font-bold text-success">
                      <Check className="h-3.5 w-3.5" /> Jadi fokus di Hari ini
                    </p>
                  ) : (
                    <button type="button" data-no-busy disabled={focused === "busy"} onClick={() => focus(i, s.judul)} className="mt-2 block text-xs font-semibold text-brand">
                      Jadikan fokus ›
                    </button>
                  )}
                  {added[i] && added[i] !== "ok" && added[i] !== "busy" && <p className="mt-1 text-xs text-danger">{added[i]}</p>}
                </div>
              ))}
            </div>
            {typeof focused === "string" && focused !== "busy" && <p className="mt-2 text-xs text-danger">{focused}</p>}
          </div>
        </div>
      )}
    </section>
  );
}
