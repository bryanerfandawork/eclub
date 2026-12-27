import { Info } from "@/components/info";
import Link from "next/link";
import { tanggalPendek, waktuWib } from "@/lib/format";
import { DecisionTag } from "@/components/team/decision-tag";
import { UnfinishedDecide, UnfinishedForm } from "@/components/team/unfinished-form";
import { POINT, UNFINISHED, decisionText, kindText, pointResultText, type PointResult, type UnfinishedQueueItem, type UnfinishedReport } from "@/lib/unfinished";

const Missing = ({ left, list }: { left: number; list: string[] }) =>
  left > 0 ? (
    <p className="mt-1.5 rounded-lg bg-paper px-3 py-2 text-xs text-ink">
      Kurang {left} poin: {list.slice(0, 6).join(", ")}
      {left > 6 ? `, +${left - 6} lagi` : ""}
    </p>
  ) : null;

/** Hasil tiap poin yang tidak dicentang (SQL 125). */
const Points = ({ list }: { list: PointResult[] }) => (
  <ul className="mt-1.5 space-y-1 rounded-lg bg-paper px-3 py-2 text-xs text-ink">
    {list.slice(0, 30).map((p) => (
      <li key={p.id}>
        {POINT[p.do].icon} <b className="font-semibold">{p.title}</b> <span className={p.do === "blocked" || (p.count ?? 0) >= 3 ? "text-danger" : "text-muted"}>{pointResultText(p)}</span>
      </li>
    ))}
    {list.length > 30 && <li className="text-muted">+{list.length - 30} poin lagi</li>}
  </ul>
);

/** Atasan: laporan "belum selesai" dari tim yang perlu diputuskan (SQL 124). */
export function UnfinishedQueue({ items, showWs = false }: { items: UnfinishedQueueItem[]; showWs?: boolean }) {
  if (!items.length) return null;
  return (
    <section id="laporan-belum" className="card scroll-mt-20 border-gold p-5 lg:p-6">
      <h2 className="font-bold text-heading">📝 Laporan pekerjaan belum selesai ({items.length})<Info>Tim sudah memberi tahu alasannya. Pilih kelanjutannya.</Info></h2>
      <ul className="mt-2 divide-y divide-line">
        {items.map((q) => (
          <li key={q.id} className="space-y-2 py-3">
            <div>
              <DecisionTag tone={q.kind === "blocked" ? "danger" : "gold"}>
                {UNFINISHED[q.kind].icon} {UNFINISHED[q.kind].label}
              </DecisionTag>
              {q.member ? (
                <Link href={`/tim/${q.ws}/tugas/${q.task}`} className="block text-[15px] font-medium text-ink hover:text-brand">
                  {q.title} ›
                </Link>
              ) : (
                <span className="block text-[15px] font-medium text-ink">{q.title}</span>
              )}
              <span className="block text-xs text-muted">
                {[showWs && `🏢 ${q.ws_name}`, `👤 ${q.who}`, `dilaporkan ${tanggalPendek(q.report_date)}`, q.items_total > 0 && `☑ ${q.items_total - q.items_left}/${q.items_total}`].filter(Boolean).join(" · ")}
              </span>
              {q.note && <p className="mt-1.5 text-sm whitespace-pre-line text-heading">&quot;{q.note}&quot;</p>}
              {q.kind === "points" ? <Points list={q.points ?? []} /> : <Missing left={q.items_left} list={q.missing} />}
            </div>
            <UnfinishedDecide id={q.id} routine={q.routine} points={q.kind === "points"} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export type UnfinishedTodo = { id: string; workspace_id: string; title: string; ws_name: string; routine: boolean; canTomorrow: boolean; late: boolean; /** Punya poin checklist: statusnya diisi per poin di kartunya. */ points?: boolean };

const TodoTitle = ({ t }: { t: UnfinishedTodo }) => (
  <span className="min-w-0 flex-1">
    <span className="block truncate text-sm font-medium text-ink">{t.title}</span>
    <span className="block truncate text-[11px] text-muted">
      🏢 {t.ws_name}
      {t.routine ? " · 🔁 rutin" : ""}
      {t.late ? " · terlambat" : ""}
    </span>
  </span>
);

/** Hari ini: ajakan melapor untuk tugas yang belum beres (sore hari, atau yang terlewat dari kemarin). */
export function UnfinishedTodoCard({ items, tomorrow, evening }: { items: UnfinishedTodo[]; tomorrow: string; evening: boolean }) {
  if (!items.length) return null;
  return (
    <div id="belum-selesai" className="mt-3 scroll-mt-24 rounded-xl border border-gold/60 bg-gold-soft/50 p-3">
      <p className="text-sm font-bold text-heading">🕔 {evening ? "Waktu kerja selesai?" : "Dari hari sebelumnya:"} {items.length} tugas belum beres</p>
      <p className="text-xs text-muted">Belum sempat? Tidak apa-apa. Beri tahu tim dengan sekali isi.</p>
      <ul className="mt-2 space-y-1.5">
        {items.slice(0, 10).map((t) => (
          <li key={t.id}>
            {t.points ? (
              <Link href={`/tim/${t.workspace_id}/tugas/${t.id}?lapor=1#lapor`} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5">
                <TodoTitle t={t} />
                <span className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-heading">Isi per poin ›</span>
              </Link>
            ) : (
              <details className="rounded-xl bg-white">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5">
                  <TodoTitle t={t} />
                  <span className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-heading">Lapor ▾</span>
                </summary>
                <div className="border-t border-line p-3">
                  <UnfinishedForm task={t.id} tomorrow={tomorrow} routine={t.routine} canTomorrow={t.canTomorrow} />
                  <Link href={`/tim/${t.workspace_id}/tugas/${t.id}`} className="mt-2 inline-block text-xs font-semibold text-brand">
                    Buka tugasnya ›
                  </Link>
                </div>
              </details>
            )}
          </li>
        ))}
      </ul>
      {items.length > 10 && <p className="mt-2 text-xs text-muted">+{items.length - 10} tugas lagi muncul setelah yang di atas dilaporkan.</p>}
    </div>
  );
}

/** Riwayat laporan di kartu tugas. */
export function UnfinishedHistory({ items, nameOf, routine, waiting }: { items: UnfinishedReport[]; nameOf: (uid: string | null) => string; routine: boolean; /** Id laporan yang sedang bisa saya putuskan. */ waiting?: string }) {
  if (!items.length) return null;
  return (
    <section id="laporan-belum" className="card scroll-mt-24 p-5 lg:p-6">
      <h2 className="font-bold text-heading">📝 Laporan belum selesai</h2>
      <ul className="mt-2 divide-y divide-line">
        {items.map((r) => (
          <li key={r.id} className="space-y-2 py-3">
            <div className="text-sm">
              <b className="text-heading">{kindText(r)}</b>
              <span className="block text-xs text-muted">
                {nameOf(r.user_id)} · {waktuWib(r.created_at)}
                {r.items_total > 0 ? ` · checklist ${r.items_total - r.items_left}/${r.items_total}` : ""}
              </span>
              {r.note && <p className="mt-1 whitespace-pre-line text-ink">{r.note}</p>}
              {r.kind === "points" ? <Points list={r.points ?? []} /> : <Missing left={r.items_left} list={r.missing} />}
              {decisionText(r, routine) && (
                <p className="mt-1.5 text-xs font-semibold text-heading">
                  {decisionText(r, routine)}
                  {r.decision_note ? `: ${r.decision_note}` : ""}
                </p>
              )}
            </div>
            {waiting === r.id && <UnfinishedDecide id={r.id} routine={routine} points={r.kind === "points"} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
