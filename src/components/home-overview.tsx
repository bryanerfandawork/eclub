import Link from "next/link";
import { ArrowRight, GraduationCap, Map as MapIcon, TrendingUp, Trophy } from "lucide-react";
import { getAssessmentResults } from "@/lib/data";
import { PLACEMENT_KEY, type Placement } from "@/lib/placement";
import { SEF_STEPS, phaseName } from "@/lib/sef";
import { getSefProgress, listCourses } from "@/lib/lms";
import { getNetWorth } from "@/lib/networth-server";
import { getLastReview, getNetWorthTrend, getNextLesson } from "@/lib/overview-server";
import { compactRupiah, tanggalPendek } from "@/lib/format";

const money = (n: number) => (n < 0 ? `−${compactRupiah(-n)}` : compactRupiah(n));
const MOOD = ["", "😞", "😕", "😐", "🙂", "😄"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** Home · gambaran besar: posisi SEF & level belajar, kekayaan bersih + tren, Rapor Mingguan terakhir. */
export async function HomeOverview() {
  const [placed, courses, nw, review, next] = await Promise.all([getAssessmentResults(PLACEMENT_KEY, 1), listCourses(), getNetWorth(), getLastReview(), getNextLesson()]);
  const [prog, trend] = await Promise.all([getSefProgress(courses), getNetWorthTrend(nw.net)]);
  const placement = (placed[0]?.scores as unknown as { placement?: Placement } | undefined)?.placement;
  const pStep = SEF_STEPS.find((s) => s.key === placement);
  // Level belajar = langkah SEF terbuka paling tinggi yang kelasnya belum tuntas.
  const lvl = SEF_STEPS.find((s) => prog.unlocked.has(s.key) && prog.stepPct[s.key] !== null && (prog.stepPct[s.key] ?? 0) < 100) ?? [...SEF_STEPS].reverse().find((s) => prog.unlocked.has(s.key) && prog.stepPct[s.key] !== null);
  const lvlPct = lvl ? prog.stepPct[lvl.key] : null;
  const max = Math.max(1, ...trend.map((t) => Math.abs(t.net)));
  const first = trend[0]?.net ?? 0;
  const diff = trend.length > 1 ? nw.net - first : 0;

  return (
    <section>
      <h2 className="mb-3 font-bold text-heading">Gambaran besar</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {/* Posisi SEF & level belajar */}
        <div className="card flex flex-col p-5">
          <span className="flex items-center gap-2 text-[11px] font-semibold tracking-wide text-gold uppercase">
            <MapIcon className="h-3.5 w-3.5" /> Posisi SEF & belajar
          </span>
          {placement ? (
            <Link href="/posisi" className="mt-1.5 block hover:underline">
              <b className="block leading-snug text-heading">{placement === "spark" ? "Spark" : `${phaseName(pStep?.phase ?? "")} · ${pStep?.name}`}</b>
              <span className="text-xs text-muted">dari Cek Posisi {tanggalPendek(placed[0].created_at.slice(0, 10))}</span>
            </Link>
          ) : (
            <Link href="/posisi" className="mt-1.5 block text-sm font-semibold text-brand">
              Cek posisi Anda di peta SEF (3 menit) ›
            </Link>
          )}
          {lvl && (
            <div className="mt-3 rounded-xl bg-paper p-3">
              <p className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-heading">
                  <GraduationCap className="h-3.5 w-3.5 text-brand" /> Level belajar: {lvl.no}. {lvl.name}
                </span>
                {lvlPct !== null && <span className="text-muted">{lvlPct}%</span>}
              </p>
              {lvlPct !== null && (
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white">
                  <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(lvlPct, 2)}%` }} />
                </div>
              )}
            </div>
          )}
          <Link href={next ? `/learn/${next.slug}/${next.lessonId}` : "/learn"} className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-semibold text-brand">
            {next ? `Lanjut: ${next.title}` : "Buka kelas"} <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
        </div>

        {/* Kekayaan bersih + tren */}
        <Link href="/keuangan/kekayaan" className="card group flex flex-col p-5 transition hover:border-gold">
          <span className="flex items-center gap-2 text-[11px] font-semibold tracking-wide text-gold uppercase">
            <TrendingUp className="h-3.5 w-3.5" /> Kekayaan bersih
          </span>
          <b className={`mt-1.5 block text-2xl ${nw.net < 0 ? "text-danger" : "text-heading"}`}>{money(nw.net)}</b>
          {trend.length > 1 ? (
            <>
              <span className={`text-xs font-semibold ${diff >= 0 ? "text-success" : "text-danger"}`}>
                {diff >= 0 ? "▲" : "▼"} {money(Math.abs(diff))} dalam {trend.length} bulan
              </span>
              <div className="mt-3 flex h-14 items-end gap-1.5" aria-label="Tren kekayaan bersih">
                {trend.map((t, i) => (
                  <div key={t.month} className="flex flex-1 flex-col items-center gap-1">
                    <div className={`w-full rounded-t ${i === trend.length - 1 ? "bg-brand" : "bg-gold/60"}`} style={{ height: `${Math.max(6, (Math.abs(t.net) / max) * 44)}px` }} title={`${t.month}: ${money(t.net)}`} />
                    <span className="text-[9px] text-muted">{BULAN[Number(t.month.slice(5)) - 1]}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <span className="mt-1 text-xs text-muted">Grafik tren 6 bulan mulai terlihat bulan depan.</span>
          )}
          <span className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <span className="rounded-lg bg-paper px-2.5 py-1.5">
              <span className="block text-muted">🧾 Utang & tagihan</span>
              <b className="text-heading">{compactRupiah(nw.debt)}</b>
            </span>
            <span className="rounded-lg bg-paper px-2.5 py-1.5">
              <span className="block text-muted">🤲 Piutang</span>
              <b className="text-heading">{compactRupiah(nw.lent + nw.receivable + nw.projectDue)}</b>
            </span>
          </span>
        </Link>

        {/* Rapor Mingguan terakhir */}
        <Link href="/evaluasi#mingguan" className="card group flex flex-col p-5 transition hover:border-gold">
          <span className="flex items-center gap-2 text-[11px] font-semibold tracking-wide text-gold uppercase">
            <Trophy className="h-3.5 w-3.5" /> Rapor Mingguan terakhir
          </span>
          {review ? (
            <>
              <span className="mt-1.5 text-xs text-muted">
                {tanggalPendek(review.created_at.slice(0, 10))} · suasana hati {MOOD[review.mood]}
              </span>
              <span className="mt-2 block text-sm text-ink">
                <b className="text-heading">Berhasil:</b> {review.win}
              </span>
              {review.focus && (
                <span className="mt-1 block text-sm text-ink">
                  <b className="text-heading">Fokus:</b> {review.focus}
                </span>
              )}
            </>
          ) : (
            <span className="mt-1.5 block text-sm text-muted">Belum ada. Setiap Minggu, luangkan 2 menit: apa yang berhasil, apa yang diperbaiki, dan fokus minggu depan.</span>
          )}
          <span className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-semibold text-brand">
            {review ? "Lihat & isi minggu ini" : "Isi sekarang"} <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      </div>
    </section>
  );
}
