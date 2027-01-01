"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { dateLong, describe, hourNow, progressOf, scheduled, type Challenge } from "@/lib/challenge";
import { todayJakarta } from "@/lib/format";
import { LogBox, type Patch } from "./log-box";
import { openFocus } from "./focus-mode";

/** Tantangan yang berjalan. Setiap kartu bisa langsung diisi di sini. */
export function ActiveList({ items: fresh, plus, remind = false }: { items: Challenge[]; plus: boolean; remind?: boolean }) {
  const [items, setItems] = useState(fresh);
  useEffect(() => setItems(fresh), [fresh]);
  const [fill, setFill] = useState<string | null>(null);
  const [hour, setHour] = useState(23);
  useEffect(() => {
    setHour(hourNow());
    // Datang dari daftar makanan di Taman: isian tantangannya langsung terbuka.
    const id = window.location.hash.replace("#tantangan-", "");
    if (items.some((c) => c.id === id && c.status === "active" && scheduled(c, todayJakarta()))) setFill(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const day = todayJakarta();
  const patch: Patch = (id, d, log, r) => setItems((l) => l.map((c) => (c.id === id ? { ...c, logs: { ...c.logs, [d]: log }, done_count: r.count ?? c.done_count, status: r.finished ? "done" : c.status } : c)));
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-heading">Sedang berjalan</h2>
      {items.map((c) => {
        const p = progressOf(c, day);
        const on = c.status === "active" && scheduled(c, day);
        return (
          <article key={c.id} id={`tantangan-${c.id}`} className="card scroll-mt-24 p-4">
            <Link href={`/tantangan/${c.id}`} className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-2xl">{c.emoji}</span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-heading">{c.title}</b>
                <span className="block truncate text-xs text-muted">{describe(c)}{remind && c.status === "active" ? (c.remind?.on ? " · 🔔" : " · 🔕") : ""}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-brand" />
            </Link>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper">
              <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(2, p.pct)}%` }} />
            </div>
            <p className="mt-1.5 flex justify-between text-xs text-muted">
              <span>
                <b className="text-heading">{c.done_count}</b> dari {c.goal_days} hari terisi
              </span>
              <span>{c.status === "paused" ? "Dijeda" : c.status === "done" ? "Selesai 🎉" : `perkiraan selesai ${dateLong(p.end)}`}</span>
            </p>
            {c.status === "done" ? (
              <button type="button" data-no-busy onClick={() => openFocus()} className="btn-gold mt-3 w-full">
                🎉 Rayakan & pilih langkah berikutnya
              </button>
            ) : c.status === "paused" ? (
              <Link href={`/tantangan/${c.id}`} className="btn-ghost mt-3 w-full">
                Lanjutkan
              </Link>
            ) : fill === c.id ? (
              <div className="mt-3">
                <LogBox c={c} day={day} hour={hour} patch={patch} plus={plus} />
              </div>
            ) : on ? (
              <button type="button" data-no-busy onClick={() => setFill(c.id)} className={`mt-3 w-full ${p.log.done ? "btn-ghost" : "btn-primary"}`}>
                {p.log.done ? "✓ Hari ini terisi. Ubah" : "Isi hari ini"}
              </button>
            ) : (
              <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-center text-xs text-muted">Hari ini tidak ada jadwal. Istirahat yang cukup, ya.</p>
            )}
          </article>
        );
      })}
    </section>
  );
}
