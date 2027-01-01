import Link from "next/link";
import { DreamToday } from "@/components/dreams/dream-today";
import { Info } from "@/components/info";
import { TargetRow } from "@/components/today/target-bar";
import { FocusRow } from "@/components/week/focus-row";
import { ReviewSheet } from "@/components/week/review-sheet";
import { getDailyRange } from "@/lib/data";
import { getDreamDay } from "@/lib/dream-daily-server";
import { todayJakarta } from "@/lib/format";
import { getTargetsNow } from "@/lib/target-server";
import { getReviewData, getWeekState } from "@/lib/week-server";
import { getBase } from "./sections";

/**
 * Satu kartu arah: mimpi utama dengan langkah dan uang kecil hari ini, lalu fokus minggu ini dan progres target.
 * Tampil sebelum daftar tugas (Ridha, 1 Jan 2027): mimpi yang mendatangi orangnya, bukan sebaliknya.
 */
export async function Week() {
  const { simple } = await getBase();
  if (simple) return null;
  const today = todayJakarta();
  const [dream, { focus, due }, targets, plans] = await Promise.all([getDreamDay().catch(() => null), getWeekState(), getTargetsNow().catch(() => []), getDailyRange(today, today)]);
  const review = due ? await getReviewData().catch(() => null) : null;
  return (
    <section id="mimpi" className="card scroll-mt-24 px-4 pt-3 pb-1">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-heading">🧭 Mimpi & arah<Info title="Mimpi & arah">Paling atas mimpi utama Anda. Setiap hari cukup satu langkah kecil dan sedikit uang. Langkah yang dipilih masuk ke daftar Dikerjakan hari ini, dan mencentangnya di mana pun sama saja. Di bawahnya ada fokus dari Rapor Mingguan dan progres target, yang naik sendiri dari catatan Anda.</Info></h2>
        {dream ? <Link href={`/goals/${dream.dream.id}#harian`} className="text-xs font-semibold text-brand">Atur ›</Link> : targets.length > 0 && <Link href="/target" className="text-xs font-semibold text-brand">Target ›</Link>}
      </div>
      <div className="divide-y divide-line">
        {dream ? (
          <DreamToday d={dream} />
        ) : (
          <Link href="/goals/baru?bantu=1" className="flex items-center gap-3 py-3 text-sm">
            <span className="text-xl" aria-hidden>✨</span>
            <span className="min-w-0 flex-1"><b className="block text-heading">Belum tahu mimpinya?</b><span className="text-xs text-muted">Jawab 3 pertanyaan, sekitar 1 menit.</span></span>
            <span className="shrink-0 rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-white">Mulai</span>
          </Link>
        )}
        {focus && <FocusRow focus={focus.focus} next={focus.week > today} planned={plans.some((p) => p.title === focus.focus.slice(0, 160))} />}
        {review && <ReviewSheet d={review} />}
        {targets.slice(0, 3).map((n) => <TargetRow key={n.t.id} n={n} />)}
      </div>
    </section>
  );
}
