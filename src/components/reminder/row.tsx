import Link from "next/link";
import { dueText, everyText, type Reminder } from "@/lib/reminder";
import { rupiah } from "@/lib/format";

const TONE = { danger: "bg-danger/10 text-danger", warn: "bg-gold-soft text-heading", muted: "bg-paper text-muted" } as const;

export function ReminderRow({ r, today, locked }: { r: Reminder; today: string; locked?: boolean }) {
  const due = dueText(today, r.due_date);
  return (
    <Link href={`/pengingat/${r.id}`} className="flex items-center gap-3 py-3 text-sm">
      <span className="text-xl">{r.emoji}</span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-heading">{r.title}</b>
        <span className="block truncate text-xs text-muted">
          {r.amount && r.flow !== "none" ? `${rupiah(r.amount)} · ` : ""}
          {everyText(r.every, r.every_n)} · {r.category}
        </span>
      </span>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[r.status === "active" && !locked ? due.tone : "muted"]}`}>
        {locked ? "Dijeda (Gratis)" : r.status === "paused" ? "Dijeda" : r.status === "done" ? "Selesai" : due.text}
      </span>
    </Link>
  );
}
