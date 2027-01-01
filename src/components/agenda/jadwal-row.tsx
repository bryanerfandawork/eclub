import Link from "next/link";
import { dayLabel, timeRange } from "@/lib/agenda-shared";
import type { Jadwal } from "@/lib/jadwal";

/** Event EClub, mentoring, atau shift di daftar Acara. Diketuk = membuka fitur asalnya. */
export function JadwalRow({ j, showDay = false }: { j: Jadwal; showDay?: boolean }) {
  const range = timeRange({ ...j, all_day: false });
  return (
    <li>
      <Link href={j.href} className={`flex gap-3 py-2.5 ${Date.parse(j.ends_at) <= Date.now() ? "opacity-60" : ""}`}>
        <span className="w-16 shrink-0 text-right text-xs leading-5 font-bold text-brand">
          {showDay && <span className="block font-semibold text-muted">{dayLabel(j.starts_at)}</span>}
          {range.replace(" WIB", "").split("–")[0]}
        </span>
        <span className="min-w-0 flex-1 border-l-2 border-gold/60 pl-3">
          <b className="block truncate text-[15px] text-heading">{j.icon} {j.title}</b>
          <span className="block truncate text-xs text-muted">{range}</span>
          <span className="block truncate text-[11px] text-muted">{j.note}</span>
        </span>
      </Link>
    </li>
  );
}
