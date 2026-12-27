import { Info } from "@/components/info";
import Link from "next/link";
import { LateDecideForm } from "@/components/team/acc";
import { tanggalPendek } from "@/lib/format";
import type { LateItem } from "@/lib/team";
import { DecisionTag } from "@/components/team/decision-tag";

/**
 * Atasan: tugas rutin tim yang lewat harinya tapi belum lengkap (SQL 077).
 * Masih dalam tenggat = orangnya masih bisa menyelesaikan. Lewat tenggat = Terlewat.
 * Atasan bisa langsung Terima saja (anggap selesai) atau Minta lengkapi (dibuka lagi + diberi waktu).
 */
export function LateQueue({ items, showWs = false, today }: { items: LateItem[]; showWs?: boolean; today: string }) {
  if (!items.length) return null;
  return (
    <section id="rutin-kurang" className="card scroll-mt-20 border-danger/40 p-5 lg:p-6">
      <h2 className="font-bold text-heading">⚠️ Tugas rutin belum lengkap ({items.length})<Info>Jadwalnya sudah lewat tapi checklist belum beres. Terima saja kalau memang tidak apa-apa, atau minta dilengkapi.</Info></h2>
      <ul className="mt-2 divide-y divide-line">
        {items.map((q) => {
          const left = q.items_total - q.items_done;
          const missed = q.status === "closed";
          return (
            <li key={q.id} className="space-y-2 py-3">
              <div>
                <DecisionTag tone={missed ? "danger" : "gold"}>Putuskan: Terima saja atau Minta lengkapi</DecisionTag>
                {q.member ? (
                  <Link href={`/tim/${q.ws}/tugas/${q.id}`} className="block text-[15px] font-medium text-ink hover:text-brand">
                    {q.title} ›
                  </Link>
                ) : (
                  <span className="block text-[15px] font-medium text-ink">{q.title}</span>
                )}
                <span className="block text-xs text-muted">
                  {[showWs && `🏢 ${q.ws_name}`, `👤 ${q.who}`, `jadwal ${tanggalPendek(q.repeat_date)}`, q.items_total > 0 && `☑ ${q.items_done}/${q.items_total}`].filter(Boolean).join(" · ")}
                </span>
                <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${missed ? "bg-danger/10 text-danger" : "bg-gold-soft text-heading"}`}>
                  {missed ? "Terlewat (lewat tenggat)" : q.late_until ? `Masih bisa diselesaikan sampai ${q.late_until === today ? "hari ini" : tanggalPendek(q.late_until)}` : "Masih bisa diselesaikan"}
                  {q.asked_at ? " · sudah diminta lengkapi" : ""}
                </span>
                {q.report && (
                  <p className="mt-1.5 text-sm text-heading">
                    Laporannya: <b>{q.report.text}</b>
                    {q.report.note ? `. "${q.report.note}"` : ""}
                  </p>
                )}
                {left > 0 && (
                  <p className="mt-1.5 rounded-lg bg-paper px-3 py-2 text-xs text-ink">
                    Kurang {left} poin: {q.missing.slice(0, 6).join(", ")}
                    {q.missing.length > 6 ? `, +${q.missing.length - 6} lagi` : ""}
                  </p>
                )}
              </div>
              <LateDecideForm task={q.id} compact />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
