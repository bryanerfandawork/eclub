import { clock, fmtDurShort } from "@/lib/worktime";
import type { Pomodoro } from "@/lib/pomodoro";

/** Siklus berurutan: ke berapa, jam, mengerjakan apa. Nomor dihitung per orang sesuai urutan waktu. */
export function PomodoroList({ list, title = "Pomodoro" }: { list: Pomodoro[]; title?: string }) {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a.started_at.localeCompare(b.started_at));
  const full = sorted.filter((p) => p.complete).length;
  return (
    <div className="text-left text-sm">
      <p className="font-semibold text-heading">🍅 {title}: {sorted.length} siklus{full < sorted.length ? ` (${full} penuh)` : ""} · fokus {fmtDurShort(sorted.reduce((n, p) => n + p.seconds, 0))}</p>
      <ol className="mt-1 divide-y divide-line">
        {sorted.map((p, i) => (
          <li key={p.id} className="flex items-baseline gap-2 py-1.5">
            <b className="w-6 shrink-0 text-heading">{i + 1}.</b>
            <span className="min-w-0 flex-1">
              <span className="block break-words text-heading">{p.label}</span>
              <span className="block text-xs text-muted">{clock(p.started_at)}–{clock(p.ended_at)} WIB · {p.preset}/{p.preset === 50 ? 10 : 5}{p.complete ? "" : " · berhenti sebelum habis"}</span>
            </span>
            <span className="shrink-0 text-muted">{fmtDurShort(p.seconds)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
