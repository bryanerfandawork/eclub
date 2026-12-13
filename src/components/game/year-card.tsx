"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { YEAR_OPTIONS } from "@/lib/year-challenge";
import type { YearState } from "@/lib/game-server";
import { setYearChallenge } from "@/app/actions/game";
import { toast } from "@/components/toast";

const tgl = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

/** Tantangan Tahunan (gratis): pilih 1/3/5 tahun untuk satu mimpi, lalu lihat tahun ke berapa & tonggaknya. */
export function YearCard({ y, dreams }: { y: YearState; dreams: { id: string; title: string }[] }) {
  const [edit, setEdit] = useState(!y.c);
  const [years, setYears] = useState<number>(y.c?.years ?? 1);
  const [dream, setDream] = useState(y.c?.dream_id ?? dreams[0]?.id ?? "");
  const [pending, start] = useTransition();
  const save = (n: number) =>
    start(async () => {
      const r = await setYearChallenge(n, dream);
      if (!r.ok) return toast(r.error ?? "Gagal.", "error");
      toast(n ? "Tantangan dimulai. Bismillah! 💪" : "Tantangan dihentikan.");
      if (n) setEdit(false);
    });

  if (!dreams.length)
    return (
      <section id="tahunan" className="card scroll-mt-24 p-5">
        <h2 className="font-bold text-heading">🎯 Tantangan Tahunan</h2>
        <p className="mt-1 text-sm text-muted">Tulis satu mimpi dulu, lalu tantang diri Anda mewujudkannya dalam 1, 3, atau 5 tahun.</p>
        <Link href="/goals" className="mt-3 inline-block text-sm font-semibold text-brand">Tulis mimpi ›</Link>
      </section>
    );

  return (
    <section id="tahunan" className="card scroll-mt-24 p-5">
      <h2 className="font-bold text-heading">🎯 Tantangan Tahunan</h2>
      {!edit && y.view && y.c ? (
        <>
          <p className="mt-1 text-sm text-ink">
            <b>{y.dream?.title ?? "Mimpi"}</b> dalam {y.view.years} tahun · <b className="text-brand">Tahun ke-{y.view.yearNo}</b>
          </p>
          <div className="mt-3 space-y-2 text-xs">
            <div>
              <div className="flex justify-between">
                <span className="text-muted">Waktu berjalan</span>
                <b className="text-heading">{y.view.timePct}% · sisa {y.view.daysLeft} hari</b>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
                <div className="h-full rounded-full bg-gold" style={{ width: `${y.view.timePct}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between">
                <span className="text-muted">Mimpi terwujud</span>
                <b className={y.dream?.achieved ? "text-success" : "text-heading"}>{y.dream?.achieved ? "Tercapai 🎉" : `${y.dream?.pct ?? 0}%`}</b>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
                <div className="h-full rounded-full bg-brand" style={{ width: `${y.dream?.pct ?? 0}%` }} />
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {y.view.marks.map((m) => (
              <span key={m.year} className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${m.passed ? "bg-success/15 text-success" : "bg-paper text-muted"}`}>
                {m.passed ? "✓" : "○"} Tahun {m.year} · {tgl(m.date)}
              </span>
            ))}
          </div>
          {(y.dream?.pct ?? 0) < y.view.timePct && !y.dream?.achieved && (
            <p className="mt-2 rounded-xl bg-gold-soft/50 px-3 py-2 text-xs text-heading">Mimpi tertinggal dari waktu. Tambah langkah atau tabungan mimpi pekan ini.</p>
          )}
          <button type="button" onClick={() => setEdit(true)} className="mt-2 text-xs font-semibold text-brand">Ubah tantangan</button>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">Pilih satu mimpi dan berapa lama Anda menantang diri mewujudkannya.</p>
          <select value={dream} onChange={(e) => setDream(e.target.value)} className="input mt-3 text-sm" aria-label="Pilih mimpi">
            {dreams.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {YEAR_OPTIONS.map((o) => (
              <button key={o.years} type="button" onClick={() => setYears(o.years)} className={`rounded-xl border p-2 text-left text-xs ${years === o.years ? "border-brand bg-brand/5" : "border-line"}`}>
                <b className="block text-heading">{o.label}</b>
                <span className="text-muted">{o.note}</span>
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <button type="button" disabled={pending || !y.ready} onClick={() => save(years)} className="btn-primary px-4 py-2 text-sm disabled:opacity-50">
              Mulai tantangan
            </button>
            {y.c && (
              <>
                <button type="button" onClick={() => setEdit(false)} className="text-xs text-muted">Batal</button>
                <button type="button" disabled={pending} onClick={() => save(0)} className="text-xs font-semibold text-danger">Hentikan</button>
              </>
            )}
          </div>
          {!y.ready && <p className="mt-2 text-[11px] text-muted">Aktif setelah admin menjalankan SQL 089.</p>}
        </>
      )}
    </section>
  );
}
