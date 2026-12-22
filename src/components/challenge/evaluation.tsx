import Link from "next/link";
import { FileDown, Lock } from "lucide-react";
import { findings, headline, isEnded, nextPlans, type Evaluation, type Review } from "@/lib/challenge-review";
import type { Challenge } from "@/lib/challenge";

/** Evaluasi satu tantangan: angka, temuan, dan saran langkah berikutnya (semua paket). PDF terbuka di Plus. */
export function EvaluationCard({ c, e, review, pdf, children }: { c: Omit<Challenge, "logs">; e: Evaluation; review: Review; pdf: boolean; children?: React.ReactNode }) {
  const list = findings(e, c, review);
  return (
    <section id="evaluasi" className="card scroll-mt-24 p-5">
      <h2 className="font-bold text-heading">{isEnded(c) ? "Evaluasi perjalananmu" : "Evaluasi sejauh ini"}</h2>
      <p className="mt-1 text-sm text-muted">{headline(e, c)}</p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {(
          [
            [`${e.pct}%`, "keteraturan"],
            [e.done, "hari terisi"],
            [e.missed, "hari terlewat"],
          ] as const
        ).map(([v, l]) => (
          <div key={l} className="rounded-2xl bg-paper px-2 py-3">
            <b className="block text-xl font-extrabold text-heading">{v}</b>
            <span className="text-[11px] text-muted">{l}</span>
          </div>
        ))}
      </div>
      {list.length > 0 && (
        <ul className="mt-3 space-y-2 text-sm text-heading">
          {list.map((f) => (
            <li key={f.text} className="flex gap-2.5">
              <span aria-hidden>{f.emoji}</span>
              <span>{f.text}</span>
            </li>
          ))}
        </ul>
      )}
      <h3 className="mt-4 text-sm font-bold text-heading">Saran langkah berikutnya</h3>
      <ul className="mt-2 space-y-2">
        {nextPlans(e, c).map((p) => (
          <li key={p.title} className="flex gap-3 rounded-2xl bg-gold-soft/50 px-3 py-2.5 text-sm">
            <span aria-hidden className="text-lg">{p.emoji}</span>
            <span>
              <b className="block text-heading">{p.title}</b>
              <span className="text-muted">{p.why}</span>
            </span>
          </li>
        ))}
      </ul>
      {children}
      {pdf ? (
        <a href={`/api/tantangan/${c.id}/pdf`} download className="btn-ghost mt-4 w-full">
          <FileDown className="h-4 w-4" /> Unduh laporan PDF
        </a>
      ) : (
        <Link href="/fitur-plus" className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-gold/60 px-3 py-2.5 text-sm text-heading">
          <Lock className="h-4 w-4 shrink-0 text-gold" />
          <span className="flex-1">Laporan PDF tantangan</span>
          <b className="text-brand">Plus ›</b>
        </Link>
      )}
    </section>
  );
}
