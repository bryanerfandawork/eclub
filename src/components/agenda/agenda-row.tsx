import Link from "next/link";
import { GUEST_LABEL, dayLabel, isPast, timeRange, type MyAgenda } from "@/lib/agenda-shared";

/** Satu baris acara: jam, nama, tempat, asal (aktivitas / undangan / Google). */
export function AgendaRow({ a, showDay = false }: { a: MyAgenda; showDay?: boolean }) {
  const past = isPast(a);
  const tags = [
    a.ws_name && `📁 ${a.ws_name}`,
    !a.mine && (a.my === "invited" ? "📨 Undangan, belum dijawab" : `📨 Diundang · ${GUEST_LABEL[a.my ?? "invited"]}`),
    a.source === "import" && "🔗 dari kalender",
  ].filter(Boolean);
  return (
    <li>
      <Link href={`/tim/acara/${a.id}`} className={`flex gap-3 py-2.5 ${past ? "opacity-60" : ""}`}>
        <span className="w-16 shrink-0 text-right text-xs leading-5 font-bold text-brand">
          {showDay && <span className="block font-semibold text-muted">{dayLabel(a.starts_at)}</span>}
          {a.all_day ? "Seharian" : timeRange(a).replace(" WIB", "").split("–")[0]}
        </span>
        <span className="min-w-0 flex-1 border-l-2 border-gold/60 pl-3">
          <b className={`block truncate text-[15px] text-heading ${a.my === "declined" ? "line-through" : ""}`}>{a.title}</b>
          <span className="block truncate text-xs text-muted">{[timeRange(a), a.location].filter(Boolean).join(" · ")}</span>
          {tags.length > 0 && <span className="block truncate text-[11px] text-muted">{tags.join(" · ")}</span>}
        </span>
      </Link>
    </li>
  );
}
