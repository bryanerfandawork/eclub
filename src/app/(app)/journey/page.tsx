import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle, Clock, Map } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { JourneyCard } from "@/components/journey-card";
import { JourneyUpdate } from "@/components/journey-update";
import { getJourney } from "@/lib/steps-server";

export const metadata = { title: "Langkah Awal" };

export default async function JourneyPage() {
  const j = await getJourney();
  return (
    <>
      <PageHeader
        eyebrow="Langkah Awal"
        title={j.setupDone ? "Lengkapi pelan-pelan, sesuai waktu Anda" : "Mulai cukup 3 langkah ringan"}
        desc={
          j.setupDone
            ? "Setup awal sudah selesai. Isian di bawah tidak wajib dan tidak dikejar waktu. Setiap isian membuat saran EClub makin cocok untuk Anda."
            : "Tulis satu mimpi (ada contohnya), Cek Posisi, lalu kenali cara EClub bekerja. Sekitar 7 menit. Setelah itu Anda memilih mau mulai dari mana."
        }
      />
      {j.setupDone ? <JourneyUpdate /> : <JourneyCard j={j} />}

      {!j.setupDone && (
        <ol className="relative mt-6 space-y-4">
          <span className="absolute top-6 bottom-6 left-[23px] w-px bg-line lg:left-[27px]" aria-hidden />
          {j.steps.map((s) => (
            <li key={s.no} id={`langkah-${s.no}`} className="relative flex scroll-mt-20 gap-4 lg:gap-5">
              <div className={`z-10 grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-base font-bold shadow-soft lg:h-14 lg:w-14 ${s.complete ? "bg-gold text-heading" : s.no === j.current ? "bg-brand text-white" : "border border-line bg-white text-heading"}`}>
                {s.no}
              </div>
              <div className={`card min-w-0 flex-1 p-5 lg:p-6 ${s.no === j.current ? "ring-2 ring-brand/15" : ""}`}>
                <h2 className="text-lg font-bold text-heading">{s.title}</h2>
                <p className="text-sm font-medium text-brand">{s.q}</p>
                <p className="mt-1 text-sm text-muted">{s.why}</p>
                <ul className="mt-3 divide-y divide-line">
                  {s.items.map((i) => (
                    <li key={i.key}>
                      <Link href={i.href} className="group flex items-center gap-3 py-2.5">
                        {i.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : <Circle className="h-5 w-5 shrink-0 text-line" strokeWidth={2.2} />}
                        <span className={`min-w-0 flex-1 text-sm font-medium ${i.done ? "text-muted" : "text-ink"}`}>{i.label}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      )}

      <section id="nanti" className="mt-8 scroll-mt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold text-heading">Lengkapi kapan saja</h2>
          <span className="text-xs font-semibold text-muted">
            {j.laterDone}/{j.laterTotal} terisi
          </span>
        </div>
        <p className="mt-1 text-sm text-muted">Tidak wajib dan tidak menahan apa pun. Pilih yang paling Anda butuhkan. Cukup satu isian setiap kali buka.</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {j.later.map((g) => (
            <div key={g.key} className="card p-5">
              <h3 className="font-bold text-heading">{g.title}</h3>
              <p className="text-xs text-muted">{g.why}</p>
              <ul className="mt-2 divide-y divide-line">
                {g.items.map((i) => (
                  <li key={i.key}>
                    <Link href={i.href} className="group flex items-center gap-3 py-2.5">
                      {i.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : <Circle className="h-5 w-5 shrink-0 text-line" strokeWidth={2.2} />}
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm font-medium ${i.done ? "text-muted" : "text-ink"}`}>
                          {i.label} {i.locked && <span className="text-xs font-semibold text-brand">(Plus)</span>}
                        </span>
                        {!i.done && i.why && <span className="block text-xs text-muted">{i.why}</span>}
                      </span>
                      {!i.done && i.min && (
                        <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted">
                          <Clock className="h-3 w-3" /> {i.min} mnt
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {j.setupDone && (
        <Link href="/pilih-awal" className="mt-4 inline-block text-sm font-semibold text-brand">
          Ganti pilihan &quot;mau mulai dari mana&quot; ›
        </Link>
      )}
      <Link href="/kenalan" className="card mt-6 flex items-center gap-3 p-5 hover:border-gold">
        <span className="text-2xl">🧭</span>
        <span className="flex-1 text-sm">
          <b className="block text-heading">Cara EClub bekerja</b>
          <span className="text-muted">Bagaimana Mimpi, Hari ini, Keuangan, Teman Tumbuh, dan fitur lain saling terhubung.</span>
        </span>
        <ArrowRight className="h-5 w-5 text-brand" />
      </Link>
      <Link href="/learn#peta" className="card mt-3 flex items-center gap-3 p-5 hover:border-gold">
        <Map className="h-6 w-6 shrink-0 text-brand" />
        <span className="flex-1 text-sm">
          <b className="block text-heading">Peta SEF & kelas berjenjang</b>
          <span className="text-muted">Survive, Sustain, Scale Up, Spread Up, beserta kelas untuk tiap tahapnya.</span>
        </span>
        <ArrowRight className="h-5 w-5 text-brand" />
      </Link>
    </>
  );
}
