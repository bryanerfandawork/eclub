import Link from "next/link";
import { Info } from "@/components/info";
import { DreamHero } from "@/components/dreams/dream-hero";
import { DreamScene } from "@/components/dreams/scene";
import { StageOrder, StageRow } from "@/components/sef/stage-card";
import { TargetRow } from "@/components/today/target-bar";
import { FocusRow } from "@/components/week/focus-row";
import { ReviewSheet } from "@/components/week/review-sheet";
import { getDailyRange } from "@/lib/data";
import { getDreamDay } from "@/lib/dream-daily-server";
import { todayJakarta } from "@/lib/format";
import { getFaith } from "@/lib/ikhtiar-server";
import { getPlacement } from "@/lib/sef-path-server";
import { getTargetsNow } from "@/lib/target-server";
import { getReviewData, getWeekState } from "@/lib/week-server";
import { getBase } from "./sections";

/** Benih mimpi untuk yang belum punya. Kuncinya sama dengan contoh di lib/dream-templates.ts. */
const SEEDS = [
  { key: "umroh", label: "🕋 Umroh", faith: true },
  { key: "rumah", label: "🏠 Rumah" },
  { key: "usaha", label: "🏪 Usaha" },
  { key: "utang", label: "🕊️ Bebas utang" },
  { key: "liburan", label: "🏝️ Liburan" },
  { key: "pendidikan", label: "🎓 Sekolah anak" },
];

/**
 * Mimpi utama, paling atas (Ridha, 1 Jan 2027: mimpi adalah ciri EClub, jangan hanya tulisan di bawah Taman).
 * Yang belum punya mimpi dibuka dengan pertanyaan yang akrab, yaitu uang, bukan dengan istilah.
 */
export async function DreamTop() {
  const { simple } = await getBase();
  if (simple) return null;
  const dream = await getDreamDay();
  if (dream) return <DreamHero d={dream} />;
  const faith = await getFaith();
  return (
    <section id="mimpi" className="card scroll-mt-24 overflow-hidden p-0" aria-label="Mulai dari satu mimpi">
      <div className="relative h-36">
        <DreamScene scene="puncak" glow={35} className="block h-full w-full" />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <b className="absolute inset-x-4 bottom-3 text-lg leading-tight text-white">Kalau uang sudah rapi, ingin dipakai untuk apa?</b>
      </div>
      <div className="p-4">
        <div className="flex flex-wrap gap-2">
          {SEEDS.filter((s) => !s.faith || faith === "islam").map((s) => (
            <Link key={s.key} href={`/goals/baru?pilih=${s.key}`} className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold text-heading hover:border-gold">{s.label}</Link>
          ))}
          <Link href="/goals/baru" className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold text-heading hover:border-gold">✏️ Lainnya</Link>
        </div>
        <Link href="/goals/baru?bantu=1" className="mt-3 flex min-h-10 items-center text-sm font-semibold text-brand">Belum tahu? Jawab 3 pertanyaan, sekitar 1 menit ›</Link>
      </div>
    </section>
  );
}

/** Arah: tahap SEF sekarang, fokus minggu ini, dan progres target. Mimpinya sendiri ada di DreamTop. */
export async function Week() {
  const { simple } = await getBase();
  if (simple) return null;
  const today = todayJakarta();
  const [at, { focus, due }, targets, plans] = await Promise.all([getPlacement(), getWeekState(), getTargetsNow().catch(() => []), getDailyRange(today, today)]);
  const review = due ? await getReviewData().catch(() => null) : null;
  return (
    <section id="arah" className="card scroll-mt-24 px-4 pt-3 pb-1">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-heading">🧭 Arah saya<Info title="Arah saya">Baris pertama adalah tahap Anda sekarang dan satu hal yang membuat Anda naik. Di bawahnya fokus dari Rapor Mingguan dan progres target, yang naik sendiri dari catatan Anda. Urutan tahapnya:<StageOrder at={at} /></Info></h2>
        {targets.length > 0 && <Link href="/target" className="text-xs font-semibold text-brand">Target ›</Link>}
      </div>
      <div className="divide-y divide-line">
        <StageRow />
        {focus && <FocusRow focus={focus.focus} next={focus.week > today} planned={plans.some((p) => p.title === focus.focus.slice(0, 160))} />}
        {review && <ReviewSheet d={review} />}
        {targets.slice(0, 3).map((n) => <TargetRow key={n.t.id} n={n} />)}
      </div>
    </section>
  );
}
