import Link from "next/link";
import { Info } from "@/components/info";
import { TargetRow } from "@/components/today/target-bar";
import { FocusRow } from "@/components/week/focus-row";
import { ReviewSheet } from "@/components/week/review-sheet";
import { getDailyRange } from "@/lib/data";
import { todayJakarta } from "@/lib/format";
import { getTargetsNow } from "@/lib/target-server";
import { getReviewData, getWeekState } from "@/lib/week-server";
import { getBase, topReady } from "./sections";

/** Satu kartu "Arah minggu ini": fokus dari evaluasi dan progres target. Kosong = tidak tampil. */
export async function Week() {
  await topReady();
  const { simple } = await getBase();
  if (simple) return null;
  const today = todayJakarta();
  const [{ focus, due }, targets, plans] = await Promise.all([getWeekState(), getTargetsNow().catch(() => []), getDailyRange(today, today)]);
  if (!focus && !due && !targets.length) return null;
  const review = due ? await getReviewData().catch(() => null) : null;
  if (!focus && !review && !targets.length) return null;
  return (
    <section className="card px-4 pt-3 pb-1">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-heading">🧭 Arah minggu ini<Info title="Arah minggu ini">Fokus = satu hal yang Anda pilih di Rapor Mingguan setiap Minggu. Target = angka dari mimpi Anda. Progresnya naik sendiri saat Anda mencatat uang di Keuangan atau berjualan di Kasir, jadi tidak perlu diisi lagi di sini.</Info></h2>
        <Link href="/target" className="text-xs font-semibold text-brand">Target ›</Link>
      </div>
      <div className="divide-y divide-line">
        {focus && <FocusRow focus={focus.focus} next={focus.week > today} planned={plans.some((p) => p.title === focus.focus.slice(0, 160))} />}
        {review && <ReviewSheet d={review} />}
        {targets.slice(0, 3).map((n) => <TargetRow key={n.t.id} n={n} />)}
      </div>
    </section>
  );
}
