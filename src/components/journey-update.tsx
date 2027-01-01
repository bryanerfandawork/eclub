import { Info } from "@/components/info";
import Link from "next/link";
import { Check, RefreshCw } from "lucide-react";
import { getAssessmentResults, getDreams } from "@/lib/data";
import { getDiscResult } from "@/lib/disc/server";
import { getIncomeProfile } from "@/lib/income-server";
import { getNoteMonths } from "@/lib/income-notes-server";
import { getTargets } from "@/lib/target-server";
import { PLACEMENT_KEY } from "@/lib/placement";
import { getLastReview } from "@/lib/overview-server";
import { isEmergency } from "@/lib/types";
import { tanggalPendek } from "@/lib/format";

const DAY = 86_400_000;
const age = (iso?: string | null) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / DAY) : null);
const when = (iso?: string | null) => (iso ? `diperbarui ${tanggalPendek(iso.slice(0, 10))}` : "belum pernah diperbarui");

type Row = { no: number; title: string; sub: string; href: string; cta: string; due: string | null };

/**
 * Untuk member yang sudah menyelesaikan setup awal: status tiap langkah, kapan terakhir diperbarui,
 * dan tanda "Saatnya diperbarui" bila angkanya mulai usang (kondisi & rencana tiap bulan, Rapor tiap minggu).
 */
export async function JourneyUpdate({ compact = false }: { compact?: boolean }) {
  const [dreams, income, placed, disc, review, notes, targets] = await Promise.all([getDreams(), getIncomeProfile().catch(() => null), getAssessmentResults(PLACEMENT_KEY, 1), getDiscResult(), getLastReview(), getNoteMonths().catch(() => null), getTargets()]);
  const active = dreams.filter((d) => d.status === "active" && !isEmergency(d));
  const noNum = active.filter((d) => !d.target_amount || !d.target_date).length;
  // Uang masuk bulan ini sudah dicatat: Peta Income terisi sendiri, tidak perlu diperbarui dengan tangan.
  const noted = (notes?.months.at(-1)?.income ?? 0) > 0;
  const incAge = noted ? 0 : age(income?.updated_at);
  const posAge = age(placed[0]?.created_at);
  const discAge = age(disc?.created_at);
  const revAge = age(review?.created_at);

  const rows: Row[] = [
    {
      no: 1,
      title: "Mimpi",
      sub: `${active.length} mimpi aktif${noNum ? ` · ${noNum} belum ada angka/tanggal` : ""}`,
      href: "/goals",
      cta: "Perbarui",
      due: active.length === 0 ? "Belum ada mimpi aktif. Tulis mimpi baru." : noNum ? "Beri angka & tanggal supaya bisa dihitung." : null,
    },
    {
      no: 2,
      title: "Kondisi saat ini",
      sub: noted ? "Peta Income terisi dari catatan Keuangan" : `Penghasilan & pengeluaran ${when(income?.updated_at)}`,
      href: posAge !== null && posAge > 90 && !(incAge === null || incAge > 30) ? "/posisi" : "/income#kondisi",
      cta: "Perbarui",
      due:
        incAge === null || incAge > 30
          ? "Sudah lebih dari sebulan. Perbarui angka bulan ini."
          : posAge !== null && posAge > 90
            ? "Sudah 3 bulan sejak tes Growth Stage. Cek ulang posisi SEF Anda."
            : null,
    },
    {
      no: 3,
      title: "Potensi diri",
      sub: disc ? `People Style ${tanggalPendek(disc.created_at.slice(0, 10))} · SWOT & aset ${when(income?.updated_at)}` : "SWOT, aset & People Style",
      href: "/potensi",
      cta: "Perbarui",
      due: discAge !== null && discAge > 180 ? "Sudah 6 bulan. Tambahkan bakat, aset, atau peluang baru." : null,
    },
    {
      no: 4,
      title: "Target & rutinitas",
      sub: `${targets.list.length} target · ${income?.plans.length ?? 0} ide penghasilan`,
      href: "/target",
      cta: "Perbarui",
      due: targets.list.length ? null : "Belum ada target. Buat satu dari mimpi Anda.",
    },
    {
      no: 5,
      title: "Evaluasi",
      sub: review ? `Rapor Mingguan terakhir ${tanggalPendek(review.created_at.slice(0, 10))}` : "Rapor Mingguan belum pernah diisi",
      href: "/evaluasi#mingguan",
      cta: "Isi rapor",
      due: revAge === null || revAge >= 7 ? "Sudah seminggu. Pilih satu fokus (1 menit)." : null,
    },
  ];
  const due = rows.filter((r) => r.due).length;

  return (
    <section id="perbarui" className="card scroll-mt-24 p-5 lg:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-bold text-heading">
            <RefreshCw className="h-4 w-4 shrink-0 text-brand" /> Perbarui perjalanan<Info>Setup awal sudah selesai. Hidup berubah, jadi perbarui langkah yang sudah tidak sesuai kapan saja.</Info></h2>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${due ? "bg-gold-soft text-brand" : "bg-success/10 text-success"}`}>{due ? `${due} belum` : "✓ Semua terkini"}</span>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {rows.filter((r) => !compact || r.due).map((r) => (
          <li key={r.no}>
            <Link href={r.href} className="group flex items-center gap-3 py-2.5">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${r.due ? "bg-gold-soft text-brand" : "bg-success/10 text-success"}`}>{r.due ? r.no : <Check className="h-4 w-4" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-heading">{r.title}</span>
                <span className={`block text-xs ${r.due ? "font-medium text-brand" : "text-muted"}`}>{r.due ?? r.sub}</span>
              </span>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${r.due ? "bg-brand text-white" : "border border-line text-heading group-hover:border-gold"}`}>{r.cta}</span>
            </Link>
          </li>
        ))}
      </ul>
      {compact && (
        <Link href="/journey" className="mt-1 inline-block text-xs font-semibold text-brand">
          Lihat semua isian ›
        </Link>
      )}
    </section>
  );
}
