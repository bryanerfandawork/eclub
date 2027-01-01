import Link from "next/link";
import { ArrowRight, BookOpen, CalendarCheck2, CalendarClock, Crosshair, Flag, FolderKanban, Sprout, Wallet } from "lucide-react";
import { getDailyRange } from "@/lib/data";
import { getHabitsToday, statusOf } from "@/lib/assistant";
import { getMyAgenda, isPast } from "@/lib/agenda";
import { getMyWorkspaces } from "@/lib/team";
import { todayJakarta } from "@/lib/format";
import { getChallenges } from "@/lib/challenge-server";
import { steadyHabits } from "@/lib/challenge";

/**
 * "Yang menggerakkan mimpi ini": satu tempat yang menunjukkan semua fitur yang terhubung
 * ke sebuah mimpi (tantangan & kebiasaan, rencana aksi, tabungan, aktivitas),
 * dan tombol untuk menyambungkan yang belum.
 */
export async function DreamLinks({ dreamId, hasTarget, hasSavings }: { dreamId: string; hasTarget: boolean; hasSavings: boolean }) {
  const today = todayJakarta();
  const from = new Date(`${today}T00:00:00+07:00`);
  const [hb, wss, daily, ch, agenda] = await Promise.all([getHabitsToday(), getMyWorkspaces(), getDailyRange(todayJakarta(-6), todayJakarta(7)), getChallenges(), getMyAgenda(from.toISOString(), new Date(from.getTime() + 120 * 86_400_000).toISOString())]);
  const events = agenda.filter((a) => a.dream_id === dreamId && !isPast(a) && a.my !== "declined");
  const mine = ch.items.filter((c) => c.dream_id === dreamId);
  const myHabits = steadyHabits(hb.habits, ch.items).filter((h) => h.dream_id === dreamId);
  // workspaces(*) ikut membawa dream_id (SQL 025). Termasuk Aktivitas sendiri (SQL 074).
  const myWs = wss.filter((w) => w.dream_id === dreamId && !w.archived);
  const workIds = new Set(myWs.map((w) => w.id));
  const plans = daily.filter((a) => (a.dream_id === dreamId || (a.workspace_id && workIds.has(a.workspace_id))) && statusOf(a) !== "closed");
  const weekDone = plans.filter((a) => a.action_date <= today && statusOf(a) === "done").length;
  const upcoming = plans.filter((a) => a.action_date >= today && statusOf(a) === "open").slice(0, 4);
  const habitDays = (id: string) => hb.logs.filter((l) => l.habit_id === id && l.log_date >= todayJakarta(-6)).length;

  const rows: { icon: typeof Sprout; title: string; ok: boolean; body: React.ReactNode; href: string; cta: string }[] = [
    {
      icon: Flag,
      title: "Usaha harian (tantangan & kebiasaan)",
      ok: mine.length + myHabits.length > 0,
      body:
        mine.length + myHabits.length > 0
          ? [...mine.map((c) => `${c.emoji} ${c.title} (${c.done_count} dari ${c.goal_days} hari)`), ...myHabits.map((h) => `${h.emoji} ${h.name} (${habitDays(h.id)}/7 hari)`)].join(" · ")
          : "Belum ada. Mimpi adalah tujuannya, tantangan adalah usaha hariannya. Pilih satu hal kecil, misalnya nabung, supaya mimpi ini terus bergerak.",
      href: mine.length === 1 && !myHabits.length ? `/tantangan/${mine[0].id}` : !mine.length && myHabits.length ? "/tantangan#kebiasaan" : `/tantangan?mimpi=${dreamId}`,
      cta: mine.length + myHabits.length ? "Buka" : "Mulai",
    },
    {
      icon: CalendarCheck2,
      title: "Rencana aksi harian",
      ok: plans.length > 0,
      body: plans.length ? (
        <>
          {weekDone} selesai dalam 7 hari terakhir.
          {upcoming.length > 0 && <span className="block text-muted">Berikutnya: {upcoming.map((a) => a.title).join(" · ")}</span>}
        </>
      ) : (
        "Belum ada rencana harian untuk mimpi ini. Jadwalkan langkah aksi di kiri ke hari ini."
      ),
      href: "/today",
      cta: "Buka",
    },
    {
      icon: Wallet,
      title: "Tabungan di kantong",
      ok: hasSavings,
      body: hasSavings ? "Uangnya sudah disisihkan di kantong Anda (lihat di atas)." : "Sisihkan uang di kantong Keuangan untuk mimpi ini. Saldo mimpi ikut bertambah otomatis.",
      href: "/keuangan",
      cta: hasSavings ? "Lihat" : "Tabung",
    },
    {
      icon: FolderKanban,
      title: "Aktivitas",
      ok: myWs.length > 0,
      body: myWs.length
        ? myWs.map((w) => `${w.name}${w.open ? ` (${w.open} tugas terbuka)` : ""}`).join(" · ")
        : "Belum ada. Kaitkan aktivitas yang membawa Anda ke mimpi ini: usaha, kuliah, karier, atau project bersama tim.",
      href: myWs.length === 1 ? `/tim/${myWs[0].id}` : myWs.length ? "/tim" : `/tim?mimpi=${dreamId}#baru`,
      cta: myWs.length ? "Buka" : "Kaitkan",
    },
    {
      icon: CalendarClock,
      title: "Acara",
      ok: events.length > 0,
      body: events.length ? events.slice(0, 3).map((a) => a.title).join(" · ") : "Belum ada. Bazar, rapat, atau janji temu yang membawa Anda lebih dekat ke mimpi ini.",
      href: events.length ? "/tim/acara" : `/tim/acara?baru=1&mimpi=${dreamId}#baru`,
      cta: events.length ? "Lihat" : "Buat",
    },
  ];
  const linked = rows.filter((r) => r.ok).length;

  return (
    <section className="card mt-6 p-5 lg:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold text-heading">Yang menggerakkan mimpi ini</h2>
        <span className="text-xs font-medium text-muted">{linked}/{rows.length} terhubung</span>
      </div>
      <p className="mt-1 text-sm text-muted">Semakin banyak yang terhubung, semakin besar peluang mimpi ini tercapai. Semua yang terhubung ikut muncul di halaman Hari ini.</p>
      <ul className="mt-4 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.title} className="flex items-start gap-3 py-3">
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${r.ok ? "bg-success/10 text-success" : "bg-paper text-muted"}`}>
              <r.icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-heading">{r.title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-ink">{r.body}</p>
            </div>
            <Link href={r.href} className="shrink-0 rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-brand hover:bg-gold-soft">
              {r.cta} ›
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        {hasTarget && (
          <Link href="/target" className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1.5 text-xs font-semibold text-brand hover:brightness-95">
            <Crosshair className="h-3.5 w-3.5" /> Jadikan target
          </Link>
        )}
        <Link href="/target#ide" className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-brand hover:bg-gold-soft">
          <ArrowRight className="h-3.5 w-3.5" /> Ide penghasilan untuk mendanai
        </Link>
        <Link href="/learn" className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-brand hover:bg-gold-soft">
          <BookOpen className="h-3.5 w-3.5" /> Kelas sesuai tahap saya
        </Link>
      </div>
    </section>
  );
}
