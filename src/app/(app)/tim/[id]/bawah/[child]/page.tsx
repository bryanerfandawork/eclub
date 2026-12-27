import { Info } from "@/components/info";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye } from "lucide-react";
import { ProgressBar } from "@/components/ui";
import { getWorkspace, isLate } from "@/lib/team";
import { childPct, getChildTasks, getChildren } from "@/lib/team-induk";
import { tanggalPendek, todayJakarta } from "@/lib/format";
import { durationLabel, getChildMeetings, lines } from "@/lib/meeting";

export const metadata = { title: "Tim di bawah" };

/** Aktivitas Induk: pimpinan melihat daftar tugas satu tim di bawahnya (baca saja). */
export default async function ChildTasksPage({ params, searchParams }: { params: Promise<{ id: string; child: string }>; searchParams: Promise<{ f?: string }> }) {
  const [{ id, child }, sp] = await Promise.all([params, searchParams]);
  const [base, kids, tasks, meets] = await Promise.all([getWorkspace(id), getChildren(id), getChildTasks(id, child), getChildMeetings(id, child)]);
  const team = kids?.children.find((c) => c.id === child && c.status === "active");
  if (!base || !kids?.allowed || !team || tasks === null) notFound();
  const today = todayJakarta();
  const late = tasks.filter((t) => isLate({ status: t.status, plan_date: t.plan_date, due_date: t.due_date }, today));
  const open = tasks.filter((t) => t.status === "open" && !late.includes(t));
  const done = tasks.filter((t) => t.status === "done");
  const filter = sp.f === "terlambat" ? "terlambat" : sp.f === "selesai" ? "selesai" : "semua";
  const groups = [
    { k: "terlambat", title: "🔴 Terlambat", list: late, tone: "border-danger/40" },
    { k: "semua", title: "Berjalan", list: open, tone: "border-line" },
    { k: "selesai", title: "✅ Selesai 30 hari terakhir", list: done, tone: "border-line" },
  ].filter((g) => filter === "semua" || g.k === filter);
  const s = team.stats;
  const pct = childPct(s);
  // Beban kerja per orang (tugas berjalan).
  const load = Object.entries(tasks.filter((t) => t.status === "open").reduce<Record<string, number>>((a, t) => ({ ...a, [t.who]: (a[t.who] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <Link href={`/tim/${id}?tab=bawah`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> {base.ws.name}
      </Link>
      <div className="mb-5">
        <p className="eyebrow">Tim di bawah · pemilik {team.owner}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-heading lg:text-3xl">
          {team.icon ?? "📁"} {team.name}
        </h1>
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 text-xs font-semibold text-muted">
          <Eye className="h-3.5 w-3.5" /> Mode lihat saja. Tugas diubah oleh tim di aktivitasnya sendiri.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-5 lg:gap-6">
        <div className="space-y-4 lg:col-span-3">
          <div className="flex gap-2 text-sm">
            {(
              [
                ["semua", `Semua (${tasks.length})`],
                ["terlambat", `Terlambat (${late.length})`],
                ["selesai", `Selesai (${done.length})`],
              ] as const
            ).map(([k, label]) => (
              <Link key={k} href={`/tim/${id}/bawah/${child}${k === "semua" ? "" : `?f=${k}`}`} className={`rounded-full px-3 py-1.5 font-semibold ${filter === k ? "bg-heading text-white" : "border border-line bg-white text-muted"}`}>
                {label}
              </Link>
            ))}
          </div>
          {groups.map((g) =>
            g.list.length === 0 ? null : (
              <section key={g.k} className={`card border p-4 ${g.tone}`}>
                <h2 className="mb-1 text-sm font-bold text-heading">
                  {g.title} <span className="font-normal text-muted">({g.list.length})</span>
                </h2>
                <ul className="divide-y divide-line">
                  {g.list.map((t) => (
                    <li key={t.id} className="py-2.5 text-sm">
                      <p className={`font-semibold ${t.status === "done" ? "text-muted line-through" : "text-heading"}`}>
                        {t.important && t.status !== "done" && <span className="mr-1 text-danger">●</span>}
                        {t.title}
                      </p>
                      <p className={`mt-0.5 text-[11px] ${g.k === "terlambat" ? "font-semibold text-danger" : "text-muted"}`}>
                        {[
                          `👤 ${t.who}${t.helpers ? ` +${t.helpers}` : ""}`,
                          t.section && `📌 ${t.section}`,
                          t.status === "done" ? t.done_at && `selesai ${tanggalPendek(t.done_at.slice(0, 10))}` : t.due_date ? `⏰ ${tanggalPendek(t.due_date)}` : `📅 ${tanggalPendek(t.plan_date)}`,
                          t.status === "open" && t.started_at && "▶ dikerjakan",
                          t.status === "review" && "🟡 menunggu ACC",
                          t.repeat_id && "🔁",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ),
          )}
          {tasks.length === 0 && <p className="card p-5 text-sm text-muted">Tim ini belum punya tugas.</p>}
          {meets && (
            <section id="rapat" className="card scroll-mt-24 p-4">
              <h2 className="text-sm font-bold text-heading">
                📝 Catatan rapat 90 hari terakhir <span className="font-normal text-muted">({meets.length})</span>
              </h2>
              {meets.length === 0 ? (
                <p className="mt-1 text-sm text-muted">Tim ini belum mencatat rapat (rapat rahasia tidak ditampilkan).</p>
              ) : (
                <ul className="mt-1 divide-y divide-line">
                  {meets.map((m) => {
                    const dur = m.started_at && m.ended_at ? Math.round((Date.parse(m.ended_at) - Date.parse(m.started_at)) / 60000) : null;
                    const dec = lines(m.decided);
                    return (
                      <li key={m.id} className="py-2.5 text-sm">
                        <p className="font-semibold text-heading">{m.title}</p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {[tanggalPendek(m.meet_date), dur != null && `⏱ ${durationLabel(dur)}`, `👥 ${m.present} hadir`, m.actions ? `🚀 ${m.actions_done}/${m.actions} tindak lanjut selesai` : null].filter(Boolean).join(" · ")}
                        </p>
                        {dec.length > 0 && (
                          <details className="mt-1 text-xs">
                            <summary className="cursor-pointer font-semibold text-brand">✅ {dec.length} keputusan</summary>
                            <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-ink">
                              {dec.map((x, i) => (
                                <li key={i}>{x}</li>
                              ))}
                            </ol>
                          </details>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-5 lg:col-span-2">
          <section className="card p-5">
            <div className="flex items-end justify-between">
              <h2 className="font-bold text-heading">Progres</h2>
              <b className="text-2xl text-heading">{pct}%</b>
            </div>
            <div className="mt-2">
              <ProgressBar value={pct} tone="brand" />
            </div>
            <p className="mt-2 text-xs text-muted">
              {s?.done ?? 0} dari {s?.total ?? 0} tugas selesai · {s?.done_week ?? 0} selesai minggu ini
            </p>
          </section>
          {load.length > 0 && (
            <section className="card p-5">
              <h2 className="font-bold text-heading">Beban kerja<Info>Tugas yang sedang berjalan per orang.</Info></h2>
              <ul className="mt-2 space-y-1.5 text-sm">
                {load.map(([who, n], i) => (
                  <li key={who} className="flex justify-between gap-2">
                    <span className="truncate text-heading">
                      {i === 0 && load.length > 1 ? "🔥 " : ""}
                      {who}
                    </span>
                    <b className="text-heading">{n}</b>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
