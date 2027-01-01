import { PageHeader } from "@/components/ui";
import { PomodoroList } from "@/components/pomodoro/list";
import { PomodoroStarter } from "@/components/pomodoro/starter";
import { NeedSql } from "@/components/shop/need-sql";
import { todayJakarta } from "@/lib/format";
import { getMe } from "@/lib/me";
import { isDemoMode } from "@/lib/supabase/config";
import { getPomodoros, pomodoroAllowed } from "@/lib/pomodoro-server";

export const metadata = { title: "Pomodoro" };

/** `?apa=` mengisi "Mengerjakan apa", supaya fitur lain bisa menautkan ke sini. */
export default async function FokusPage({ searchParams }: { searchParams: Promise<{ apa?: string }> }) {
  const [{ user }, sp, plus] = await Promise.all([isDemoMode ? { user: null } : getMe(), searchParams, pomodoroAllowed()]);
  const today = todayJakarta();
  const list = user ? await getPomodoros({ userId: user.id, from: today, to: today }) : [];
  if (!list) return <NeedSql n="180" />;
  const apa = (sp.apa ?? "").slice(0, 120);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="Pomodoro" desc="Fokus pada satu hal, ditemani musik, lalu istirahat sebentar." />
      <section className="card p-5">
        <PomodoroStarter key={apa} bare plus={plus} label={apa} />
      </section>
      <section className="card p-5">
        {list.length ? <PomodoroList list={list} title="Hari ini" /> : <p className="text-sm text-muted">Belum ada siklus hari ini. Pilih satu hal, lalu mulai.</p>}
      </section>
    </div>
  );
}
