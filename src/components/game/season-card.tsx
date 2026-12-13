"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { SEASON_FREE, SEASON_GOALS, SEASON_GOLD, seasonDone, type SeasonInfo, type SeasonProgress } from "@/lib/season";
import { claimSeason } from "@/app/actions/game";
import { toast } from "@/components/toast";

/** Kartu Musim di Taman Tumbuh: 3 target per 3 bulan, hadiah jalur biasa (semua) + jalur emas (Plus). */
export function SeasonCard({ info, p, ready, plus }: { info: SeasonInfo; p: SeasonProgress; ready: boolean; plus: boolean }) {
  const [got, setGot] = useState({ free: p.free, gold: p.gold });
  const [pending, start] = useTransition();
  const done = seasonDone(p);
  const goals = [
    { label: "Hari terisi", v: p.active, max: SEASON_GOALS.active },
    { label: "Hari lengkap (4 laporan)", v: p.full, max: SEASON_GOALS.full },
    { label: "Peti misi dibuka", v: p.chests, max: SEASON_GOALS.chests },
  ];
  const take = (gold: boolean) =>
    start(async () => {
      const r = await claimSeason(gold);
      if (!r.ok) return toast(r.error ?? "Gagal.", "error");
      setGot((g) => ({ ...g, [gold ? "gold" : "free"]: true }));
      toast(`Hadiah musim +${r.points} poin! 🎉`);
    });
  return (
    <section id="musim" className="card scroll-mt-24 p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-bold text-heading">
          {info.emoji} {info.name} {info.year}
        </h2>
        <span className="shrink-0 text-xs text-muted">{info.daysLeft} hari lagi</span>
      </div>
      <p className="mt-0.5 text-xs text-muted">{info.note} Musim baru tiap 3 bulan.</p>
      <ul className="mt-3 space-y-2">
        {goals.map((g) => (
          <li key={g.label}>
            <div className="flex justify-between text-xs">
              <span className="text-ink">{g.label}</span>
              <b className={g.v >= g.max ? "text-success" : "text-heading"}>
                {Math.min(g.v, g.max)}/{g.max}
              </b>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
              <div className={`h-full rounded-full ${g.v >= g.max ? "bg-success" : "bg-brand"}`} style={{ width: `${Math.min(100, Math.round((g.v / g.max) * 100))}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-line p-2.5">
          <b className="block text-heading">Jalur biasa</b>
          <span className="text-muted">+{SEASON_FREE} poin · semua member</span>
          {got.free ? (
            <p className="mt-1.5 font-semibold text-success">✓ Sudah diambil</p>
          ) : (
            <button type="button" disabled={!ready || !done || pending} onClick={() => take(false)} className="mt-1.5 w-full rounded-full bg-brand py-1 font-semibold text-white disabled:opacity-40">
              {done ? "Ambil" : "Belum tercapai"}
            </button>
          )}
        </div>
        <div className="rounded-xl border border-gold/60 bg-gold-soft/30 p-2.5">
          <b className="block text-heading">Jalur emas ✨</b>
          <span className="text-muted">+{SEASON_GOLD} poin · Plus</span>
          {got.gold ? (
            <p className="mt-1.5 font-semibold text-success">✓ Sudah diambil</p>
          ) : plus ? (
            <button type="button" disabled={!ready || !done || pending} onClick={() => take(true)} className="mt-1.5 w-full rounded-full bg-gold py-1 font-semibold text-white disabled:opacity-40">
              {done ? "Ambil" : "Belum tercapai"}
            </button>
          ) : (
            <Link href="/fitur-plus" className="mt-1.5 flex items-center justify-center gap-1 rounded-full border border-gold/60 py-1 font-semibold text-heading">
              <Lock className="h-3 w-3 text-gold" /> Buka dengan Plus
            </Link>
          )}
        </div>
      </div>
      {!ready && <p className="mt-2 text-[11px] text-muted">Hadiah musim aktif setelah admin menjalankan SQL 089.</p>}
    </section>
  );
}
