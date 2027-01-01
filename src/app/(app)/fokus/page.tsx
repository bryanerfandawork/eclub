import { PageHeader } from "@/components/ui";
import { FocusStart } from "@/components/pomodoro/focus-start";
import { PomodoroList } from "@/components/pomodoro/list";
import { PomodoroStarter } from "@/components/pomodoro/starter";
import { NeedSql } from "@/components/shop/need-sql";
import { getFeedPlan } from "@/lib/feed-plan-server";
import { todayJakarta } from "@/lib/format";
import { getMe } from "@/lib/me";
import { isDemoMode } from "@/lib/supabase/config";
import { getPomodoros, pomodoroAllowed } from "@/lib/pomodoro-server";

export const metadata = { title: "Pomodoro" };

/** `?apa=` mengisi "Mengerjakan apa", supaya fitur lain bisa menautkan ke sini. */
export default async function FokusPage({ searchParams }: { searchParams: Promise<{ apa?: string }> }) {
  const [{ user }, sp, plus, plan] = await Promise.all([isDemoMode ? { user: null } : getMe(), searchParams, pomodoroAllowed(), getFeedPlan().catch(() => null)]);
  const today = todayJakarta();
  const list = user ? await getPomodoros({ userId: user.id, from: today, to: today }) : [];
  if (!list) return <NeedSql n="180" />;
  // Rencana, langkah mimpi, dan tugas hari ini yang belum selesai. Memilihnya tidak wajib.
  const jobs = plan ? [...plan.rencana.items, ...plan.rencana.late].filter((i) => !i.done && (i.tick?.t === "rencana" || i.tick?.t === "tugas")).slice(0, 8) : [];
  const apa = (sp.apa ?? "").slice(0, 120);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="Pomodoro" desc="Fokus pada satu hal, ditemani musik, lalu istirahat sebentar." />
      <section className="card p-5">
        <PomodoroStarter key={apa} bare plus={plus} label={apa} />
      </section>
      {jobs.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold text-heading">Atau pilih dari daftar hari ini</h2>
          <ul className="mt-1 divide-y divide-line">
            {jobs.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block break-words text-ink">{i.title}</span>
                  {i.note && <span className="block text-xs text-muted">{i.note}</span>}
                </span>
                <FocusStart kind={i.tick!.t === "tugas" ? "task" : "plan"} id={i.id} title={i.title} workspaceId={i.href.match(/^\/tim\/([0-9a-f-]{36})\//)?.[1]} className="min-h-10 shrink-0 rounded-full border border-line bg-white px-3 text-xs font-bold text-brand">Mulai fokus</FocusStart>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="card p-5">
        {list.length ? <PomodoroList list={list} title="Hari ini" /> : <p className="text-sm text-muted">Belum ada siklus hari ini. Pilih satu hal, lalu mulai.</p>}
      </section>
    </div>
  );
}
