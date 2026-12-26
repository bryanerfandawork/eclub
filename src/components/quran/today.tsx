import Link from "next/link";
import { BookOpen, Check, ChevronRight } from "lucide-react";
import { todayJakarta } from "@/lib/format";
import { getQuran, quranShown } from "@/lib/quran-server";
import { namaAyat, pagesOn, resumeAt, started, targetOf } from "@/lib/quran";

/** Satu baris "Lanjut baca" di Hari ini. Hanya untuk yang sudah mulai membaca, dan diam selama jeda. */
export async function QuranToday() {
  if (!(await quranShown())) return null;
  const d = await getQuran();
  const today = todayJakarta();
  if (!d || !started(d) || (d.paused && d.paused >= today)) return null;
  const n = pagesOn(d.logs, today);
  const target = targetOf(d, today, n);
  const r = resumeAt(d);
  const ok = n >= target;
  return (
    <Link href="/quran" className="card flex items-center gap-3 p-4">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${ok ? "bg-success text-white" : "bg-gold-soft text-brand"}`}>{ok ? <Check className="h-5 w-5" strokeWidth={3} /> : <BookOpen className="h-5 w-5" />}</span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-heading">Lanjut baca {namaAyat(r.s, r.a)}</b>
        <span className="block text-sm text-muted">
          {n > target ? n : `${n} dari ${target}`} halaman hari ini{ok ? ". Semoga berkah 🤲" : ""}
        </span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
    </Link>
  );
}
