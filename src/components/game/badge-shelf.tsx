import Link from "next/link";
import type { Badge } from "@/lib/badges";

/** Rak lencana di Taman Tumbuh: yang sudah didapat tampil di atas, sisanya dilipat. */
export function BadgeShelf({ badges }: { badges: Badge[] }) {
  const got = badges.filter((b) => b.got);
  const next = badges.find((b) => !b.got);
  return (
    <section id="lencana" className="card scroll-mt-24 p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="font-bold text-heading">🏅 Lencana</h2>
        <span className="text-xs text-muted">
          {got.length}/{badges.length} didapat
        </span>
      </div>
      {got.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {got.map((b) => (
            <span key={b.key} title={b.hint} className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-heading">
              <span className="text-base">{b.emoji}</span> {b.title}
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">Isi laporan harian pertama untuk lencana pertama Anda.</p>
      )}
      {next && (
        <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-xs text-ink">
          Berikutnya: <b>{next.emoji} {next.title}</b> · {next.hint}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <Link href="/juara" className="text-xs font-semibold text-brand">🏆 Papan Juara pekan ini ›</Link>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-xs font-semibold text-brand">Lihat semua lencana</summary>
        <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {badges.map((b) => (
            <li key={b.key} className={`rounded-xl border p-2.5 text-xs ${b.got ? "border-gold/50 bg-gold-soft/40" : "border-line opacity-60"}`}>
              <span className={`text-xl ${b.got ? "" : "grayscale"}`}>{b.emoji}</span>
              <p className="mt-0.5 font-bold text-heading">{b.title}</p>
              <p className="text-muted">{b.hint}</p>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
