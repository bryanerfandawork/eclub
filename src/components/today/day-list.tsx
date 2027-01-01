"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, Circle } from "lucide-react";
import { canTick, useTick } from "@/components/day/use-tick";
import type { GuideItem } from "@/lib/day-guide";
import type { DayKey } from "./day-tiles";

export type DayGroup = { key: Extract<DayKey, "kebiasaan" | "tugas" | "syukur">; items: GuideItem[]; done: number; total: number };
const INFO = {
  kebiasaan: { icon: "🔁", title: "Kebiasaan hari ini", open: "#kebiasaan", empty: "Belum ada kebiasaan. Mulai dari satu yang ringan.", add: ["Tambah kebiasaan", "/tantangan#kebiasaan"] },
  tugas: { icon: "✅", title: "Tugas hari ini", open: "#rencana", empty: "Belum ada tugas. Tulis satu hal terpenting.", add: ["Tambah tugas", "#rencana"] },
  syukur: { icon: "🙏", title: "Syukur hari ini", open: "#isi-syukur", empty: "Belum ada. Tulis satu hal kecil yang Anda syukuri.", add: ["Tulis syukur", "#isi-syukur"] },
} as const;
const SHOW = 4;

/**
 * Daftar kebiasaan, tugas, dan syukur hari ini, langsung terlihat (Ridha, 1 Jan 2027). Datanya getFeedPlan, centangnya sama dengan 4 tombol dan Taman.
 * Yang lengkap (tambah, jadwal ulang, laporan) tetap di balik tombolnya. Selama tombol itu terbuka, daftar pendeknya disembunyikan supaya tidak dobel.
 */
export function DayList({ groups }: { groups: DayGroup[] }) {
  const [open, setOpen] = useState<DayKey | null>(null);
  const { busy, tick, isDone } = useTick();
  useEffect(() => {
    const on = (e: Event) => setOpen((e as CustomEvent<DayKey | null>).detail);
    window.addEventListener("eclub:panel-now", on);
    return () => window.removeEventListener("eclub:panel-now", on);
  }, []);
  const list = groups.filter((g) => g.key !== open);
  if (!list.length) return null;
  return (
    <section className="card divide-y divide-line" aria-label="Kebiasaan, tugas, dan syukur hari ini">
      {list.map((g) => {
        const t = INFO[g.key];
        return (
          <div key={g.key} className="px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-heading"><span aria-hidden>{t.icon}</span> {t.title}</h2>
              {g.total > 0 && <span className={`text-xs font-semibold ${g.done >= g.total ? "text-success" : "text-muted"}`}>{g.done}/{g.total}</span>}
            </div>
            {g.items.length === 0 ? (
              <p className="mt-1 text-sm text-muted">{t.empty}</p>
            ) : (
              <ul className="mt-1">
                {g.items.slice(0, SHOW).map((i) => {
                  const done = isDone(i);
                  const body = (
                    <>
                      {done ? <CheckCircle2 className="h-6 w-6 shrink-0 text-success" aria-hidden /> : <Circle className="h-6 w-6 shrink-0 text-line" strokeWidth={2.2} aria-hidden />}
                      <span className="min-w-0 flex-1">
                        <span className={`line-clamp-2 text-[15px] leading-snug ${done ? "text-muted line-through" : "text-ink"}`}>{i.title}</span>
                        {(i.late || i.note) && <span className={`block truncate text-xs ${i.late && !done ? "font-semibold text-danger" : "text-muted"}`}>{[i.late && !done && "Terlambat", i.note].filter(Boolean).join(" · ")}</span>}
                      </span>
                    </>
                  );
                  if (g.key === "syukur") return <li key={i.id} className="flex min-h-9 items-center gap-3 py-1 text-[15px] text-ink"><span className="w-6 shrink-0 text-center" aria-hidden>💛</span><span className="line-clamp-2 min-w-0 flex-1">{i.title}</span></li>;
                  const row = "flex min-h-12 w-full items-center gap-3 py-1.5 text-left";
                  return (
                    <li key={i.id}>
                      {canTick(i) ? (
                        <button type="button" data-no-busy aria-pressed={done} disabled={busy} onClick={() => tick(i, !done)} className={row}>{body}</button>
                      ) : (
                        <Link href={i.href} className={row}>{body}<ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden /></Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="flex items-center justify-between text-xs font-bold text-brand">
              <a href={t.add[1]} className="inline-flex min-h-9 items-center">+ {t.add[0]}</a>
              {g.items.length > 0 && g.key !== "syukur" && <a href={t.open} className="inline-flex min-h-9 items-center">{g.items.length > SHOW ? `Lihat semua (${g.items.length})` : "Lihat semua"} ›</a>}
            </div>
          </div>
        );
      })}
    </section>
  );
}
