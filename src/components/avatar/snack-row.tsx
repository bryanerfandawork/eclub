"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { Info } from "@/components/info";
import { claimGame } from "@/app/actions/game";
import { toast } from "@/components/toast";
import { SNACKS, type SnackKey } from "@/lib/avatar";
import { POINT_SNACK, type SnackState } from "@/lib/game";

/**
 * Camilan Teman Tumbuh (Ridha, 27 Des 2026): aktivitas lain di EClub yang ikut memberi makan, terisi sendiri.
 * Belum ada = tautan ke fiturnya. Sudah ada = poin diambil dengan satu ketukan.
 */
export function SnackRow({ items, name, night }: { items: SnackState[]; name: string; night: boolean }) {
  const [got, setGot] = useState<SnackKey[]>([]);
  const [busy, start] = useTransition();
  const take = (key: SnackKey) =>
    start(async () => {
      const r = await claimGame(`suap_${key}`).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi.", points: 0 }));
      if (!r.ok) return toast(r.error ?? "Belum terambil. Coba lagi.", "error");
      setGot((g) => [...g, key]);
      if (r.points) toast(`Nyam! +${r.points} poin 🎉`);
    });
  const done = items.filter((i) => i.state !== "kosong").length;
  // Terbuka sendiri hanya bila ada poin yang bisa diambil.
  const ready = items.some((i) => i.state === "ambil");
  return (
    <details className="mt-3" open={ready}>
      <summary className={`mb-1.5 cursor-pointer py-1 text-xs font-semibold ${night ? "text-white/80" : "text-heading/80"}`}>
        🍪 Camilan {name}{done ? `: ${done} terisi` : ""}
        <Info title={`Camilan ${name}`} light={night}>Terisi sendiri dari aktivitas lain di EClub. Kalau ada tanda poin, ketuk untuk mengambilnya. Kalau belum terisi, ketuk untuk membuka fiturnya.</Info>
      </summary>
      <div className="grid grid-cols-3 gap-1.5">
        {SNACKS.map((s) => {
          const raw = items.find((i) => i.key === s.key)?.state ?? "kosong";
          const state = got.includes(s.key) ? "beres" : raw;
          const cls = `flex min-h-10 w-full items-center gap-1.5 rounded-xl px-2 py-1.5 text-left text-[10px] leading-tight font-semibold transition ${
            state === "kosong" ? (night ? "bg-white/5 text-white/70 hover:bg-white/15" : "bg-white/50 text-muted hover:bg-white") : night ? "bg-gold/30 text-white" : "bg-gold-soft text-heading"
          }`;
          const body = (
            <>
              <span aria-hidden className={`text-base ${state === "kosong" ? "opacity-50 grayscale" : ""}`}>{s.emoji}</span>
              <span className="min-w-0 flex-1">{s.label}</span>
              {state === "beres" && <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-label="sudah" />}
              {state === "kunci" && <Lock className="h-3 w-3 shrink-0 text-gold" aria-label="Poinnya khusus Plus" />}
              {state === "ambil" && <span className="shrink-0 rounded-full bg-gold px-1.5 py-0.5 font-bold text-white">+{POINT_SNACK}</span>}
            </>
          );
          return state === "ambil" ? (
            <button key={s.key} type="button" data-no-busy disabled={busy} onClick={() => take(s.key)} aria-label={`Ambil ${POINT_SNACK} poin ${s.label}`} className={`${cls} active:scale-95 disabled:opacity-60`}>
              {body}
            </button>
          ) : (
            <Link key={s.key} href={state === "kunci" ? "/fitur-plus" : s.href} className={cls}>
              {body}
            </Link>
          );
        })}
      </div>
    </details>
  );
}
