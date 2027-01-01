import Link from "next/link";
import { CheckCircle2, Circle, Lock } from "lucide-react";
import { Info } from "@/components/info";
import { PATH, PHASE_ROW, STAGE, phaseOf } from "@/lib/sef-path";
import { getPlacement, getSefNow } from "@/lib/sef-path-server";
import type { Placement } from "@/lib/placement";
import type { SefStepKey } from "@/lib/sef";
import { AdvanceButton } from "./advance-button";

/** Urutan bertumbuh versi EClub, untuk isi tanda tanya. Ditulis sekali, dipakai di Taman dan Hari ini. */
export function StageOrder({ at }: { at?: string | null }) {
  return (
    <span className="mt-3 block space-y-2.5">
      {PATH.map((p, i) => (
        <span key={p} className={`flex gap-2.5 text-sm ${p === at ? "rounded-xl bg-gold-soft px-2 py-1.5" : ""}`}>
          <span>{STAGE[p].icon}</span>
          <span><b className="text-heading">{i + 1}. {STAGE[p].name}</b> <span className="text-xs text-muted">({STAGE[p].phase})</span><span className="block">{STAGE[p].plain}</span></span>
        </span>
      ))}
    </span>
  );
}

type StagePct = Partial<Record<SefStepKey, number | null>>;

/** Semua tahap berurutan, dengan persen kelasnya. Gratis: terbuka sampai tahap sekarang, sisanya terbuka dengan Plus. */
function Stages({ at, stepPct, full }: { at: Placement | null; stepPct: StagePct; full: boolean }) {
  const here = at ? PATH.indexOf(at) : 0;
  const openUpTo = full ? PATH.length - 1 : Math.max(1, here);
  return (
    <ol className="divide-y divide-line">
      {PATH.map((p, i) => {
        const pct = p === "spark" ? null : stepPct[p];
        if (i > openUpTo)
          return (
            <li key={p}>
              <Link href="/fitur-plus" className="flex min-h-12 items-center gap-3 py-2 text-sm">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-paper"><Lock className="h-4 w-4 text-muted" /></span>
                <span className="min-w-0 flex-1 truncate text-muted">{STAGE[p].name}</span>
                <span className="shrink-0 text-xs font-bold text-brand">Buka dengan Plus ›</span>
              </Link>
            </li>
          );
        return (
          <li key={p}>
            <Link href={p === "spark" ? "/my-life" : "/learn"} className="flex min-h-12 items-center gap-3 py-2 text-sm">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg ${p === at ? "bg-brand" : "bg-gold-soft"}`} aria-hidden>{STAGE[p].icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-heading"><b>{STAGE[p].name}</b> <span className="text-xs text-muted">{p === at ? "· Anda di sini" : STAGE[p].phase}</span></span>
                {pct != null && <span className="mt-1 flex items-center gap-2 text-[11px] font-semibold text-muted"><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper"><span className="block h-full rounded-full bg-gold" style={{ width: `${Math.max(pct, 2)}%` }} /></span>kelas {pct}%</span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Tahap saya di Taman: posisi sekarang, 2 atau 3 hal yang membuat naik, dan satu tahap sesudahnya.
 * Wilayah perjalanan yang dulu terpisah menjadi lipatan "Lihat semua tahap" di sini (Ridha, 1 Jan 2027: isinya sama).
 */
export async function StageCard({ face, stepPct, full }: { /** Teman Tumbuh kecil di tahap sekarang. */ face?: React.ReactNode; stepPct: StagePct; full: boolean }) {
  const [at, now] = await Promise.all([getPlacement(), getSefNow()]);
  const all = (
    <details className="group mt-3 border-t border-line">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">Lihat semua tahap ({PATH.length})</span>
        <span className="hidden group-open:inline">Tutup</span>
      </summary>
      <Stages at={at} stepPct={stepPct} full={full} />
    </details>
  );
  if (!at)
    return (
      <section id="tahap" className="card scroll-mt-24 p-4 pb-1 lg:p-5 lg:pb-1">
        <h2 className="text-lg font-bold text-heading">Tahap saya<Info title="Urutan bertumbuh">EClub memakai urutan bernama SEF: Survive, Sustain, Scale Up, lalu Spread Up. Semuanya berawal dari Spark.<StageOrder /></Info></h2>
        <div className="mt-3 flex items-center gap-3">
          {face}
          <p className="min-w-0 flex-1 text-sm"><b className="block text-base text-heading">Anda sedang di tahap mana?</b>10 pertanyaan pilihan, sekitar 3 menit. Sesudah itu Anda tahu satu hal yang perlu dikerjakan lebih dulu.</p>
        </div>
        <Link href="/posisi" className="btn-primary mt-3 w-full">Isi Growth Stage, 3 menit</Link>
        {all}
      </section>
    );
  const s = STAGE[at];
  const phase = PHASE_ROW.findIndex((p) => p.key === phaseOf(at));
  const next = now?.next ? STAGE[now.next] : null;
  return (
    <section id="tahap" className="card scroll-mt-24 p-4 pb-0 lg:p-5 lg:pb-0">
      <h2 className="text-lg font-bold text-heading">Tahap saya<Info title="Urutan bertumbuh">EClub memakai urutan bernama SEF: Survive, Sustain, Scale Up, lalu Spread Up. Semuanya berawal dari Spark. Tidak perlu terburu-buru, cukup selesaikan tahap yang sekarang.<StageOrder at={at} /></Info></h2>
      <ol className="mt-3 flex items-start" aria-label="Urutan fase">
        {PHASE_ROW.map((p, i) => (
          <li key={p.key} className="relative flex-1 text-center" aria-current={i === phase ? "step" : undefined}>
            {i > 0 && <span aria-hidden className={`absolute top-[9px] right-1/2 h-1 w-full ${i <= phase ? "bg-gold" : "bg-line"}`} />}
            <span className={`relative z-10 mx-auto block h-[22px] w-[22px] rounded-full border-4 ${i < phase ? "border-gold bg-gold" : i === phase ? "border-gold bg-brand" : "border-line bg-card"}`} />
            <span className={`mt-1 block text-[11px] leading-tight ${i === phase ? "font-bold text-brand" : "text-muted"}`}>{p.name}</span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-2xl">{s.icon}</span>
        <p className="min-w-0 flex-1 text-sm"><b className="block text-base text-heading">{s.name}</b>{s.plain}</p>
        {face}
      </div>
      {now && (
        <>
          <ul className="mt-3 divide-y divide-line">
            {now.checks.map((c) => (
              <li key={c.label}>
                <Link href={c.href} className="flex min-h-11 items-center gap-2.5 py-2 text-sm">
                  {c.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : <Circle className="h-5 w-5 shrink-0 text-line" strokeWidth={2.2} />}
                  <span className={`min-w-0 flex-1 ${c.done ? "text-muted" : "text-ink"}`}>{c.label}</span>
                  {!c.done && <span className="shrink-0 text-xs font-semibold text-brand">{c.note ?? "Buka"} ›</span>}
                </Link>
              </li>
            ))}
          </ul>
          {next && now.ready ? (
            <AdvanceButton name={next.name} after={s.after} />
          ) : next ? (
            <p className="mt-2 rounded-xl bg-paper px-3 py-2.5 text-xs text-muted">Sesudah ini: <b className="text-heading">{next.icon} {next.name}</b>. {next.plain}</p>
          ) : now.ready ? (
            <p className="mt-2 rounded-xl bg-gold-soft px-3 py-2.5 text-sm text-heading">{s.after} Terus jaga, dan ajak orang lain bertumbuh.</p>
          ) : null}
        </>
      )}
      {all}
      <Link href="/posisi" className="flex min-h-11 items-center justify-center border-t border-line text-xs font-semibold text-muted">Isi Growth Stage lagi ›</Link>
    </section>
  );
}

/** Satu baris di Hari ini: tahap sekarang dan hal berikutnya. */
export async function StageRow() {
  const [at, now] = await Promise.all([getPlacement(), getSefNow()]);
  if (!at)
    return (
      <Link href="/posisi" className="flex min-h-12 items-center gap-3 py-2.5 text-sm">
        <span className="text-xl" aria-hidden>🧭</span>
        <span className="min-w-0 flex-1"><b className="block text-heading">Anda sedang di tahap mana?</b><span className="text-xs text-muted">10 pertanyaan pilihan, sekitar 3 menit.</span></span>
        <span className="shrink-0 text-xs font-bold text-brand">Cek ›</span>
      </Link>
    );
  const todo = now?.checks.find((c) => !c.done);
  return (
    <Link href="/dashboard#tahap" className="flex min-h-12 items-center gap-3 py-2.5 text-sm">
      <span className="text-xl" aria-hidden>{STAGE[at].icon}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-heading">Tahap {STAGE[at].name}</b>
        <span className="block text-xs text-muted">{now?.ready && now.next ? `Lengkap! Siap naik ke ${STAGE[now.next].name}` : todo ? `Berikutnya: ${todo.label}` : STAGE[at].plain}</span>
      </span>
      {now && <span className="shrink-0 text-xs font-bold text-brand">{now.done}/{now.checks.length} ›</span>}
    </Link>
  );
}
