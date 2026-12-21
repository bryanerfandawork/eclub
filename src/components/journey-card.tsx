import Link from "next/link";
import { ArrowRight, Check, Route } from "lucide-react";
import type { Journey } from "@/lib/steps-server";

/** Kartu utama Home selama setup: 3 langkah ringan, progres, dan satu tombol "Langkah berikutnya". */
export function JourneyCard({ j }: { j: Journey }) {
  const cur = j.steps[j.current - 1];
  return (
    <section className="relative overflow-hidden rounded-3xl bg-brand p-5 text-white shadow-lift lg:p-7">
      <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-gold/25 blur-3xl" />
      <div className="relative flex items-center justify-between gap-3">
        <p className="eyebrow flex items-center gap-1.5">
          <Route className="h-3.5 w-3.5" /> Mulai dalam 3 langkah · ±7 menit
        </p>
        <Link href="/journey" className="text-xs font-semibold text-white/80 hover:text-white">
          Lihat semua ›
        </Link>
      </div>
      <div className="relative mt-4 grid grid-cols-3 gap-1.5 lg:gap-2.5">
        {j.steps.map((s) => {
          const on = s.no === j.current;
          return (
            <Link key={s.no} href={`/journey#langkah-${s.no}`} className={`rounded-2xl p-2 text-center transition lg:p-3 ${on ? "bg-white text-heading" : s.complete ? "bg-white/20" : "bg-white/5 hover:bg-white/10"}`}>
              <span className={`mx-auto grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${on ? "bg-brand text-white" : s.complete ? "bg-gold text-heading" : "bg-white/15"}`}>
                {s.complete ? <Check className="h-4 w-4" /> : s.no}
              </span>
              <span className={`mt-1.5 block text-[10px] leading-tight font-semibold lg:text-xs ${on ? "" : "text-white/85"}`}>{s.title}</span>
              <span className={`mt-0.5 hidden text-[10px] lg:block ${on ? "text-muted" : "text-white/55"}`}>
                {s.items[0]?.min ? `±${s.items[0].min} menit` : ""}
              </span>
            </Link>
          );
        })}
      </div>
      <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${Math.max(3, j.pct)}%` }} />
      </div>
      <div className="relative mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-snug font-bold">
            Langkah {cur.no}: {cur.title}
          </p>
          <p className="mt-0.5 text-sm text-white/75">{cur.why}</p>
          <p className="mt-2 text-xs text-gold">Tidak ada isian panjang. Keuangan, potensi diri, dan rencana income boleh diisi nanti, pelan-pelan.</p>
        </div>
        {j.next ? (
          <Link href={j.next.href} className="btn-gold shrink-0 py-3">
            {j.next.label} <ArrowRight className="h-4 w-4" />
          </Link>
        ) : (
          <div className="flex shrink-0 flex-col gap-2 sm:items-end">
            <Link href="/today" className="btn-gold py-3">
              Isi laporan hari ini <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/journey#nanti" className="text-center text-xs font-semibold text-white/80 hover:text-white">
              Lengkapi kapan saja ›
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

/** Setelah setup selesai: ringkas, di bagian bawah Home. */
export function JourneyMini() {
  return (
    <Link href="/journey" className="card flex items-center gap-3 p-4 hover:border-gold">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold text-heading">
        <Check className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <b className="block text-heading">Setup awal selesai</b>
        <span className="text-muted">Lengkapi atau perbarui mimpi, kondisi, potensi, dan rencana Anda kapan saja.</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
    </Link>
  );
}
