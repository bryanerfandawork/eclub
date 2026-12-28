"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Loader2, Plus, Sparkles } from "lucide-react";
import { applyAiAction } from "@/app/actions/ai";
import type { Nudge } from "@/lib/ai-actions";
import { greetNow } from "@/lib/format";

const OPEN_KEY = "eclub_nudge_open";

/** Pengingat cerdas Pro AI di atas Hari ini (dibuat sekali sehari).
 *  Ringkas secara bawaan (1 baris + jumlah saran); ketuk untuk membuka.
 *  Pilihan buka/tutup diingat di perangkat. */
export function SmartNudge() {
  const [n, setN] = useState<Nudge | null | undefined>(undefined);
  const [st, setSt] = useState<Record<number, "busy" | "ok" | string>>({});
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      setOpen(localStorage.getItem(OPEN_KEY) === "1");
    } catch {}
  }, []);
  const toggle = () =>
    setOpen((o) => {
      try {
        localStorage.setItem(OPEN_KEY, o ? "0" : "1");
      } catch {}
      return !o;
    });
  useEffect(() => {
    fetch("/api/ai/nudge")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setN(j?.nudge ?? null))
      .catch(() => setN(null));
  }, []);
  // Aplikasi dibuka lagi setelah ditinggal: sapaan mengikuti jam sekarang.
  const [, setTick] = useState(0);
  useEffect(() => {
    const on = () => document.visibilityState === "visible" && setTick((t) => t + 1);
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  if (n === null) return null;
  if (n === undefined)
    return (
      <div className="flex items-center gap-2.5 rounded-2xl border border-gold/40 bg-gold-soft/40 px-4 py-2.5 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-brand" /> Menyiapkan
        pengingat cerdas…
      </div>
    );
  const add = async (i: number, judul: string) => {
    setSt((s) => ({ ...s, [i]: "busy" }));
    const r = await applyAiAction({
      type: "rencana",
      judul,
      tanggal: "",
      dream_id: "",
      emoji: "",
      teks: "",
    }).catch(() => ({ error: "Gagal." }));
    setSt((s) => ({ ...s, [i]: r.error ?? "ok" }));
  };
  return (
    <section className="animate-rise rounded-2xl border border-gold/40 bg-gradient-to-br from-gold-soft/70 to-white shadow-soft">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 px-4 py-3 text-left"
      >
        <Sparkles className="h-4 w-4 shrink-0 text-gold" />
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold tracking-wide text-brand uppercase">
            Pengingat cerdas
          </span>
          <span
            className={`block text-sm font-semibold text-heading ${open ? "" : "truncate"}`}
          >
            {greetNow(n.sapaan)}
          </span>
        </span>
        {n.poin.length > 0 && !open && (
          <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white">
            {n.poin.length} saran
          </span>
        )}
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-brand transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="px-4 pb-4">
          {n.poin.length > 0 && (
            <ul className="space-y-2">
              {n.poin.map((p, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-2xl bg-white/80 p-3 text-sm text-ink"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                  <span className="flex-1">{p.teks}</span>
                  {p.rencana &&
                    (st[i] === "ok" ? (
                      <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-success">
                        <Check className="h-3.5 w-3.5" /> Masuk rencana
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={st[i] === "busy"}
                        onClick={() => add(i, p.rencana)}
                        title={p.rencana}
                        className="flex shrink-0 items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-xs font-bold text-white disabled:opacity-60"
                      >
                        {st[i] === "busy" ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Plus className="h-3 w-3" />
                        )}{" "}
                        Rencana
                      </button>
                    ))}
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/asisten?mode=jurnal"
            className="mt-3 inline-flex text-sm font-semibold text-brand"
          >
            Ceritakan hari ini ke Asisten →
          </Link>
        </div>
      )}
    </section>
  );
}
