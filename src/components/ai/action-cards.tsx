"use client";

import { useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { applyAiAction } from "@/app/actions/ai";
import { ACTION_META, type AiAction } from "@/lib/ai-actions";
import type { Draft } from "@/lib/fin-parse";
import { openQuickAddDrafts } from "@/components/finance/quick-add";

type St = "" | "busy" | "ok" | "skip" | string;

const day = (d: string) => {
  if (!d) return "Hari ini";
  const t = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const tm = new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  if (d === t) return "Hari ini";
  if (d === tm) return "Besok";
  return new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });
};

/** Baca kalimat transaksi lewat Asisten Catat, lalu buka lembar Catat untuk dicek & disimpan. */
async function openFinance(text: string): Promise<string | null> {
  const r = await fetch("/api/keuangan/pintar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
  const j = (await r.json().catch(() => ({}))) as { drafts?: Draft[]; error?: string };
  if (!r.ok || !j.drafts?.length) return j.error ?? "Transaksinya belum terbaca.";
  openQuickAddDrafts(j.drafts, text);
  return null;
}

/**
 * Kartu usulan dari asisten: rencana, kebiasaan, catat uang, syukur, langkah mimpi.
 * Tidak ada yang tersimpan sebelum pengguna menekan Simpan.
 */
export function ActionCards({ actions, dreams }: { actions: AiAction[]; dreams: { id: string; title: string }[] }) {
  const [st, setSt] = useState<St[]>(() => actions.map(() => ""));
  const set = (i: number, v: St) => setSt((s) => s.map((x, j) => (j === i ? v : x)));
  const dreamName = (id: string) => dreams.find((d) => d.id === id)?.title;

  const save = async (i: number) => {
    const a = actions[i];
    set(i, "busy");
    if (a.type === "keuangan") {
      const err = await openFinance(a.teks || a.judul);
      return set(i, err ?? "ok");
    }
    const r = await applyAiAction(a).catch(() => ({ error: "Koneksi terputus." }));
    set(i, r.error ?? "ok");
  };

  const saveAll = async () => {
    const money: string[] = [];
    for (let i = 0; i < actions.length; i++) {
      if (st[i] === "ok" || st[i] === "skip") continue;
      const a = actions[i];
      if (a.type === "keuangan") {
        money.push(a.teks || a.judul);
        set(i, "busy");
        continue;
      }
      await save(i);
    }
    // Semua transaksi dibuka sekaligus di lembar Catat (Simpan semua).
    if (money.length) {
      const err = await openFinance(money.join(", "));
      actions.forEach((a, i) => a.type === "keuangan" && st[i] !== "skip" && set(i, err ?? "ok"));
    }
  };

  const left = st.filter((s) => s === "" || (s !== "ok" && s !== "skip" && s !== "busy")).length;

  return (
    <div className="mt-2 space-y-2 pl-9">
      {actions.map((a, i) => {
        const m = ACTION_META[a.type];
        const s = st[i];
        const err = s && !["busy", "ok", "skip"].includes(s) ? s : "";
        return (
          <div key={i} className={`flex items-center gap-3 rounded-2xl border bg-white p-3 transition ${s === "ok" ? "border-success/40 bg-success/5" : s === "skip" ? "opacity-50" : "border-line"}`}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-paper text-lg">{a.type === "kebiasaan" && a.emoji ? a.emoji : m.emoji}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold tracking-wide text-muted uppercase">
                {m.label}
                {a.type === "rencana" && ` · ${day(a.tanggal)}`}
              </p>
              <p className="truncate text-sm font-semibold text-heading">{a.type === "keuangan" ? a.teks || a.judul : a.judul}</p>
              {a.dream_id && dreamName(a.dream_id) && <p className="truncate text-xs text-muted">💎 {dreamName(a.dream_id)}</p>}
              {err && <p className="text-xs text-danger">{err}</p>}
            </div>
            {s === "ok" ? (
              <span className="flex items-center gap-1 text-xs font-bold text-success">
                <Check className="h-4 w-4" /> {a.type === "keuangan" ? "Dibuka" : "Tersimpan"}
              </span>
            ) : s === "skip" ? (
              <span className="text-xs text-muted">Dilewati</span>
            ) : (
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => set(i, "skip")} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-paper" aria-label="Lewati">
                  <X className="h-4 w-4" />
                </button>
                <button type="button" disabled={s === "busy"} onClick={() => save(i)} className="flex h-8 items-center gap-1 rounded-full bg-brand px-3 text-xs font-bold text-white disabled:opacity-60">
                  {s === "busy" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : a.type === "keuangan" ? "Catat" : "Simpan"}
                </button>
              </div>
            )}
          </div>
        );
      })}
      {actions.length > 1 && left > 1 && (
        <button type="button" onClick={saveAll} className="w-full rounded-2xl border-2 border-dashed border-brand/30 py-2 text-sm font-bold text-brand hover:bg-brand/5">
          Simpan semua ({left})
        </button>
      )}
    </div>
  );
}
