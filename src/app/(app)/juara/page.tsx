import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { getLeaderboard } from "@/lib/game-server";
import { BoardToggle } from "./toggle";

export const metadata = { title: "Papan Juara" };

const MEDAL = ["🥇", "🥈", "🥉"];

export default async function JuaraPage() {
  const b = await getLeaderboard();
  return (
    <>
      <PageHeader eyebrow="Taman Tumbuh" title="Papan Juara pekan ini" desc="Poin 7 hari terakhir dari laporan harian & misi. Hanya member yang memilih ikut yang tampil, dengan nama singkat." />
      <div className="mx-auto max-w-xl space-y-4">
        {b.ready ? <BoardToggle on={b.joined} /> : <p className="rounded-2xl bg-gold-soft px-4 py-3 text-sm text-heading">Papan Juara aktif setelah admin menjalankan SQL 086.</p>}
        {b.rows.length > 0 ? (
          <ol className="card divide-y divide-line">
            {b.rows.map((r) => (
              <li key={`${r.rank}-${r.name}`} className={`flex items-center gap-3 px-4 py-2.5 ${r.me ? "bg-gold-soft/40" : ""}`}>
                <span className="w-7 text-center text-sm font-bold text-heading">{MEDAL[r.rank - 1] ?? r.rank}</span>
                <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-paper">
                  <TemanTumbuh a={r.avatar} size={40} still />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-heading">
                  {r.name}
                  {r.me ? " (Anda)" : ""}
                </span>
                <span className="text-sm font-bold text-brand">{r.points.toLocaleString("id-ID")}</span>
              </li>
            ))}
          </ol>
        ) : (
          b.ready && <p className="card p-5 text-center text-sm text-muted">Belum ada yang ikut pekan ini. Jadilah yang pertama!</p>
        )}
        <p className="text-center text-xs text-muted">
          Yang terpenting tetap perjalanan Anda sendiri. <Link href="/dashboard#lencana" className="font-semibold text-brand">Lihat lencana Anda ›</Link>
        </p>
      </div>
    </>
  );
}
