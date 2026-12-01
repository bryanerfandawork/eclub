import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { AssistantPanel } from "./assistant-panel";
import { getAssistantStats } from "@/lib/assistant";

/**
 * Home: statistik & gambaran besar. Isi harian (rencana, tugas, kebiasaan, lapor keuangan) hanya ada di Hari ini,
 * jadi di sini cukup satu tombol menuju ke sana.
 */
export async function AssistantHome({ streak }: { streak: number }) {
  const stats = await getAssistantStats();
  const left = stats.today.open + stats.overdue.length;
  return (
    <div className="space-y-5 lg:space-y-6">
      <Link href="/today" className="flex items-center gap-4 rounded-2xl bg-brand p-4 text-white shadow-lift transition hover:brightness-110 lg:p-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10 text-2xl">☀️</span>
        <span className="min-w-0 flex-1">
          <b className="block">Buka Hari ini</b>
          <span className="block text-sm text-white/75">
            {stats.today.total ? `${stats.today.done}/${stats.today.total} rencana selesai` : "Belum ada rencana hari ini"}
            {left > 0 ? ` · ${left} menunggu` : ""}
          </span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0 text-gold" />
      </Link>

      <section id="statistik" className="scroll-mt-24">
        <AssistantPanel stats={stats} streak={streak} />
        {stats.week.topDream && (
          <p className="mt-2 px-1 text-xs text-muted">
            <Sparkles className="mr-1 inline h-3.5 w-3.5 text-gold" /> Minggu ini paling maju: <b className="text-heading">{stats.week.topDream.title}</b>
          </p>
        )}
      </section>
    </div>
  );
}
