import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { YearState } from "@/lib/game-server";

/** Ringkasan tantangan "Wujudkan mimpi" (dulu Tantangan Tahunan) untuk kartu di Taman. null = tidak sedang berjalan. */
export type DreamRun = { title: string; sub: string; pct: number; next: string | null };
export function dreamRun(y: YearState): DreamRun | null {
  if (!y.c || !y.view) return null;
  return {
    title: y.dream?.title ?? "Mimpi",
    sub: y.dream?.achieved ? "Tercapai 🎉" : `Tahun ke-${y.view.yearNo} dari ${y.view.years}`,
    pct: y.dream?.pct ?? 0,
    // Peringatan "tertinggal" ada di halamannya; di daftar cukup langkah berikutnya.
    next: (y.plan.find((p) => !p.warn) ?? y.plan[0])?.title ?? null,
  };
}

/** Kartu di daftar "Sedang berjalan" (/tantangan), sejajar dengan tantangan harian. */
export function DreamRunCard({ run }: { run: DreamRun }) {
  return (
    <article className="card p-4">
      <Link href="/tantangan/mimpi" className="flex items-center gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-2xl">💎</span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-heading">{run.title}</b>
          <span className="block truncate text-xs text-muted">Wujudkan mimpi · {run.sub}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-brand" />
      </Link>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper">
        <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(2, run.pct)}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-muted">
        Mimpi terwujud <b className="text-heading">{run.pct}%</b>
      </p>
      {run.next && <p className="mt-2 text-sm text-heading">Berikutnya: {run.next}</p>}
      <Link href="/tantangan/mimpi" className="btn-ghost mt-3 w-full">
        Lihat langkahnya
      </Link>
    </article>
  );
}
