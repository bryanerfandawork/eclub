import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { clockAt, overdue, type MyShift } from "@/lib/shift";
import type { WsShift } from "@/lib/shift-server";

/** Kartu di Hari ini: shift yang berjalan, atau jadwal yang mulai dalam 12 jam. Tidak tampil bila tidak ada. */
export function ShiftCard({ my }: { my: MyShift | null }) {
  if (!my) return null;
  const run = my.running;
  const next = my.shops.flatMap((s) => s.mine_days.filter((d) => !d.done && Date.parse(d.starts) - Date.now() < 12 * 3600_000).map((d) => ({ ...d, shop: s.name, plan_: s.plans.find((p) => p.id === d.plan)?.name ?? "Shift" }))).sort((a, b) => a.starts.localeCompare(b.starts))[0];
  if (!run && !next) return null;
  const over = !!run && overdue(run);
  const late = !run && Date.parse(next.starts) < Date.now();
  return (
    <Link href={over ? "/shift?selesai=1" : "/shift"} className={`flex items-center gap-3 rounded-2xl border p-4 text-sm ${over ? "border-danger/30 bg-danger/5" : run ? "border-success/30 bg-success/5" : late ? "border-danger/30 bg-danger/5" : "border-gold/40 bg-gold-soft/50"}`}>
      {run ? <span className="h-3 w-3 shrink-0 animate-pulse rounded-full bg-success" /> : <CalendarClock className="h-5 w-5 shrink-0 text-brand" />}
      <span className="min-w-0 flex-1">
        <b className="block truncate text-heading">{run ? over ? `Shift ${run.plan_name} sudah selesai?` : `Shift ${run.plan_name} berjalan` : `Shift ${next.plan_} · ${clockAt(next.starts)}–${clockAt(next.ends)} WIB`}</b>
        <span className="block truncate text-muted">{run ? over ? `Jadwal sampai ${clockAt(run.plan_end!)} WIB, masih berjalan` : `${run.shop_name}, sejak ${clockAt(run.started_at)} WIB` : `${next.shop}${next.duty ? ` · ${next.duty}` : ""}`}</span>
      </span>
      <span className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold ${over ? "bg-brand text-white" : run ? "bg-white text-heading" : "bg-success text-white"}`}>{over ? "Selesai" : run ? "Buka" : "Mulai"}</span>
    </Link>
  );
}

/** Strip di halaman Aktivitas: siapa yang bertugas hari ini di bisnis yang terhubung. */
export function WsShiftStrip({ list }: { list: WsShift[] }) {
  if (!list.length) return null;
  return (
    <section className="card mb-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-heading"><CalendarClock className="h-4 w-4 text-gold" /> Bertugas hari ini <span className="font-normal text-muted">(WIB)</span></h2>
        <Link href="/shift" className="text-xs font-semibold text-brand">Shift saya</Link>
      </div>
      <ul className="mt-2 flex flex-wrap gap-2 text-xs">
        {list.map((w, i) => {
          const on = !!w.started_at && !w.ended_at;
          return (
            <li key={i} className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${on ? "border-success/40 bg-success/5" : "border-line"}`}>
              <span className={`h-2 w-2 rounded-full ${on ? "bg-success" : w.ended_at ? "bg-muted" : "bg-line"}`} />
              <b className="text-heading">{w.name.split(" ")[0]}</b>
              <span className="text-muted">{w.plan_name}{w.duty ? ` · ${w.duty}` : ""}{on ? ` · sejak ${clockAt(w.started_at!)}` : w.ended_at ? " · selesai" : w.starts ? ` · ${clockAt(w.starts)}` : ""}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
