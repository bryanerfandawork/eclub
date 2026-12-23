import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { MoneyRecords } from "@/components/team/money-records";
import { MoneyReportForm } from "@/components/team/money-report";
import { todayJakarta } from "@/lib/format";
import { canManage, getWorkspace, personName } from "@/lib/team";
import { moneyCats, moneyOn } from "@/lib/ws-money";
import { getWsMoney, getWsReports, managesBook } from "@/lib/ws-money-server";

export const metadata = { title: "Laporan uang" };

/** Laporan uang satu aktivitas (SQL 122): kirim banyak item tanpa tugas, dan lihat status semua laporan. */
export default async function MoneyReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getWorkspace(id);
  if (!data || data.ws.solo) notFound();
  const { ws, people, role, me, tasks } = data;
  const [money, reports] = await Promise.all([getWsMoney(id), getWsReports(id)]);
  const on = moneyOn(money) && !ws.archived;
  const boss = await managesBook(money?.book_id);
  const choices = on && money ? { pockets: money.pockets, routes: money.routes, cats: { in: moneyCats(money.book_kind, "in"), out: moneyCats(money.book_kind, "out") } } : null;
  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/tim/${id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-brand">
        <ArrowLeft className="h-4 w-4" /> {ws.name}
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-heading">💰 Laporan uang</h1>
      <p className="mt-1 text-sm text-muted">Tulis semua uang masuk dan keluar hari ini dalam satu laporan. Setelah dicek dan di-ACC, baru tercatat di keuangan.</p>

      {reports === null ? (
        <p className="mt-5 rounded-2xl border border-line bg-white p-4 text-sm text-ink">Laporan uang terpisah aktif setelah SQL 122 dijalankan.</p>
      ) : choices ? (
        <MoneyReportForm ws={id} choices={choices} today={todayJakarta()} minDay={todayJakarta(-60)} />
      ) : (
        <p className="mt-5 rounded-2xl border border-line bg-white p-4 text-sm text-ink">
          Aktivitas ini belum terhubung ke buku keuangan.{" "}
          {role === "owner" ? (
            <Link href={`/tim/${id}?tab=pengaturan#uang-tugas`} className="font-semibold text-brand">
              Hubungkan di Pengaturan ›
            </Link>
          ) : (
            "Minta pemilik aktivitas menghubungkannya di Pengaturan."
          )}
        </p>
      )}

      {reports && reports.length > 0 && (
        <section className="mt-5">
          <h2 className="font-bold text-heading">Riwayat laporan</h2>
          <p className="mb-2 text-xs text-muted">{canManage(role) || boss ? "Semua laporan uang di aktivitas ini." : "Hanya laporan yang Anda kirim."}</p>
          <MoneyRecords
            ws={id}
            records={reports}
            choices={choices}
            names={Object.fromEntries(people.map((p) => [p.user_id, personName(p)]))}
            me={me}
            manage={canManage(role)}
            boss={boss}
            taskTitles={Object.fromEntries(tasks.map((t) => [t.id, t.title]))}
          />
        </section>
      )}
    </div>
  );
}
