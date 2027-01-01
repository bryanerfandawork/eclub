import Link from "next/link";
import { Info } from "@/components/info";
import { DreamSeeds } from "@/components/dreams/dream-seeds";
import { DreamStrip } from "@/components/dreams/dream-strip";
import { StageOrder, StageRow } from "@/components/sef/stage-card";
import { TargetRow } from "@/components/today/target-bar";
import { FocusRow } from "@/components/week/focus-row";
import { ReviewSheet } from "@/components/week/review-sheet";
import { getDailyRange } from "@/lib/data";
import { getDreamDayList } from "@/lib/dream-daily-server";
import { todayJakarta } from "@/lib/format";
import { getFaith } from "@/lib/ikhtiar-server";
import { getPlacement } from "@/lib/sef-path-server";
import { getTargetsNow } from "@/lib/target-server";
import { getReviewData, getWeekState } from "@/lib/week-server";
import { getBase } from "./sections";

/** Mimpi di Hari ini: kecil, berfoto, dengan tombol cepat. Yang lengkap ada di Taman (Ridha, 1 Jan 2027). */
export async function DreamTop() {
  const { simple } = await getBase();
  if (simple) return null;
  const list = await getDreamDayList();
  return list.length ? <DreamStrip list={list} /> : <DreamSeeds islam={(await getFaith()) === "islam"} small />;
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
