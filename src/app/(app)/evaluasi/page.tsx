import Link from "next/link";
import { Part } from "@/components/part";
import { CheckCircle2, ChevronDown, Flame, Gem, Trophy } from "lucide-react";
import { AskAi } from "@/components/ai/ask-ai";
import { ProTeaser } from "@/components/ai/pro-teaser";
import { RaporAiCard } from "@/components/ai/rapor-ai";
import { HashOpen } from "@/components/hash-open";
import { Info } from "@/components/info";
import { DreamProgress } from "@/components/links/dream-progress";
import { PageHeader } from "@/components/ui";
import { WeekBars } from "@/components/week-bars";
import { ReviewForm } from "@/components/week/review-form";
import { aiConfigured } from "@/lib/ai";
import { getChallengeWeek } from "@/lib/challenge-server";
import { getProgressStats } from "@/lib/data";
import { tanggalPendek } from "@/lib/format";
import { getAccount, isAdmin } from "@/lib/plans";
import { PREV_OK } from "@/lib/week";
import { getReviewData, getReviews } from "@/lib/week-server";

export const metadata = { title: "Evaluasi" };

const MOOD = ["", "😞", "😕", "😐", "🙂", "🤩"];

/**
 * Evaluasi mingguan (31 Des 2026): angka terisi dari catatan, member memilih satu fokus, fokusnya tampil di Hari ini.
 * Isian yang sama muncul sebagai pop-up di Hari ini setiap Minggu (components/week).
 */
export default async function EvaluasiPage() {
  const [stats, acc, week, d, reviews] = await Promise.all([getProgressStats(), getAccount(), getChallengeWeek(), getReviewData(), getReviews()]);
  const proAi = aiConfigured() && (acc.tier === "pro" || isAdmin(acc.role));
  const rate = stats.dailyTotal30 ? Math.round((stats.dailyDone30 / stats.dailyTotal30) * 100) : 0;
  const progress = [
    { icon: Flame, value: `${stats.streak} hari`, label: "Hari konsisten" },
    { icon: CheckCircle2, value: stats.dailyDone30, label: "Rencana selesai (30 hari)" },
    { icon: Gem, value: stats.dreamsActive, label: "Mimpi aktif" },
    { icon: Trophy, value: stats.dreamsAchieved, label: "Mimpi tercapai" },
  ];
  // Jawaban "berhasil?" ditulis di evaluasi berikutnya, jadi dicocokkan dengan fokus minggu sebelumnya.
  const past = reviews.filter((r) => r.id !== d.saved?.id).slice(0, 4);
  const resultOf = (w: string) => {
    const next = reviews.filter((r) => r.week > w).sort((a, b) => a.week.localeCompare(b.week))[0];
    return PREV_OK.find(([k]) => k === next?.prev_ok);
  };

  return (
    <>
      <HashOpen />
      <PageHeader
        eyebrow="Rapor Mingguan · 1 menit"
        title="Evaluasi"
        desc="Angkanya terisi sendiri dari catatan Anda. Pilih satu fokus, lalu fokus itu tampil di Hari ini setiap hari. Minggu depan EClub bertanya apakah berhasil."
        action={!proAi && aiConfigured() ? <AskAi q="Bantu saya mengevaluasi minggu ini: apa yang berjalan baik dan apa yang perlu diperbaiki?">Evaluasi dengan AI</AskAi> : undefined}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <section id="mingguan" className="card scroll-mt-24 p-5 lg:p-6">
            <div className="mb-4 flex items-baseline justify-between gap-2">
              <h2 className="font-bold text-heading">Minggu {d.range}</h2>
              {d.saved && <span className="shrink-0 text-xs font-semibold text-success">✓ Sudah diisi</span>}
            </div>
            <ReviewForm key={d.saved?.id ?? "baru"} d={d} />
          </section>

          {proAi ? <RaporAiCard /> : aiConfigured() && <ProTeaser title="Rapor Mingguan AI" desc="AI membaca seminggu Anda, lalu memberi 3 saran. Satu ketukan jadi fokus atau rencana. Khusus EClub Pro AI." href="/paket#pro-ai" />}

          {week.length > 0 && (
            <section className="card p-5 lg:p-6">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-bold text-heading">Tantanganmu minggu ini</h2>
                <Link href="/tantangan" className="text-xs font-semibold text-brand">
                  Semua ›
                </Link>
              </div>
              <ul className="mt-2 divide-y divide-line">
                {week.map((w) => (
                  <li key={w.id}>
                    <Link href={`/tantangan/${w.id}`} className="flex items-center gap-3 py-3 text-sm">
                      <span className="text-2xl">{w.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-heading">{w.title}</b>
                        <span className="block truncate text-xs text-muted">
                          {w.total} dari {w.goal} hari{w.dream ? ` · ✨ ${w.dream}` : ""}
                        </span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${w.done >= w.days ? "bg-success/10 text-success" : "bg-paper text-heading"}`}>
                        {w.done}/{w.days} hari
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <details id="progres" className="card group scroll-mt-24 p-5 lg:p-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
              <span>
                <b className="text-heading">Progres 30 hari</b>
                <span className="block text-xs text-muted">
                  {rate}% rencana selesai · {stats.dreamActionsDone} langkah mimpi selesai
                </span>
              </span>
              <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
            </summary>
            <div className="my-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {progress.map(({ icon: Icon, value, label }) => (
                <div key={label} className="rounded-2xl bg-paper p-4">
                  <Icon className="h-5 w-5 text-gold" />
                  <p className="mt-2 text-xl font-bold text-heading">{value}</p>
                  <p className="mt-0.5 text-xs text-muted">{label}</p>
                </div>
              ))}
            </div>
            <p className="mb-2 text-xs font-semibold text-muted">Aksi 7 hari terakhir</p>
            <WeekBars days={stats.last7} />
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                ["Kartu Karakter", "/dashboard#karakter"],
                ["Sertifikat SEF", "/sertifikat"],
              ].map(([l, h]) => (
                <Link key={h} href={h} className="rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-brand hover:bg-gold-soft">
                  {l} ›
                </Link>
              ))}
            </div>
          </details>
        </div>

        <aside className="space-y-4">
          <Part quiet><DreamProgress title="Mimpi Anda minggu ini" /></Part>
          {past.length > 0 && (
            <div className="card p-5">
              <p className="font-bold text-heading">Fokus sebelumnya<Info title="Fokus sebelumnya">Tandanya berasal dari jawaban Anda di minggu sesudahnya: berhasil, sebagian, atau belum. Belum berhasil tidak apa-apa, fokusnya boleh dipilih lagi.</Info></p>
              <ul className="mt-2 divide-y divide-line">
                {past.map((r) => {
                  const ok = resultOf(r.week);
                  return (
                    <li key={r.id} className="py-2.5 text-sm">
                      <p className="flex justify-between gap-2 text-xs text-muted">
                        <span>Mulai {tanggalPendek(r.week)}{r.mood ? ` ${MOOD[r.mood]}` : ""}</span>
                        {ok && <span className="font-semibold text-heading">{ok[2]} {ok[1]}</span>}
                      </p>
                      <p className="font-semibold break-words text-heading">{r.focus || "Tanpa fokus"}</p>
                      {r.win && <p className="text-xs break-words text-muted">Berhasil: {r.win}</p>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <div className="card p-5">
            <h3 className="font-bold text-heading">
              Ada yang berubah?
              <Info>Penghasilan berubah atau ada ide baru? Sesuaikan supaya hitungan mimpi tetap tepat.</Info>
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {[
                ["Target", "/target"],
                ["Peta Income", "/income"],
                ["Tantangan & kebiasaan", "/tantangan"],
              ].map(([l, h]) => (
                <Link key={h} href={h} className="rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-brand hover:bg-gold-soft">
                  {l} ›
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
