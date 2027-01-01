"use client";

import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { progressOf, scheduled, type Challenge } from "@/lib/challenge";
import { openFocus } from "./focus-mode";

/** Satu-satunya kartu Tantangan di Hari ini & Taman. Ada yang berjalan = ringkasan + buka Mode Fokus. Belum ada = ajakan satu baris. */
export function ChallengeCard({ items, day, row = false }: { items: Challenge[]; day: string; /** Satu baris di kartu Kebiasaan (Hari ini), hanya saat belum ada yang berjalan. */ row?: boolean }) {
  const live = items.filter((c) => c.status === "active" || c.status === "done");
  if (!live.length && row)
    return (
      <Link href="/tantangan" className="flex items-center gap-3 px-4 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-soft text-lg">🎯</span>
        <b className="min-w-0 flex-1 truncate text-sm text-heading">{items.length ? "Lanjutkan tantanganmu" : "Mulai satu tantangan"}</b>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
      </Link>
    );
  if (!live.length)
    return (
      <Link href="/tantangan" className="flex items-center gap-3 rounded-2xl border border-gold/50 bg-gradient-to-r from-gold-soft to-white px-4 py-3 text-sm hover:border-gold">
        <span className="text-2xl">🎯</span>
        <span className="min-w-0 flex-1">
          <b className="block text-heading">{items.length ? "Tantanganmu sedang dijeda" : "Mulai satu tantangan"}</b>
          <span className="text-xs text-muted">{items.length ? "Lanjutkan kapan pun kamu siap. Hitungannya masih utuh." : "Ibadah, sehat, nabung, belajar, atau tulis sendiri."}</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
      </Link>
    );
  const todays = live.filter((c) => c.status === "done" || scheduled(c, day));
  const done = todays.filter((c) => c.logs[day]?.done).length;
  return (
    <section className="rounded-2xl bg-gradient-to-br from-brand-deep to-brand p-4 text-white shadow-soft" aria-label="Tantanganmu">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold">🎯 Tantanganmu</h2>
        <Link href="/tantangan" className="text-xs font-semibold text-gold">
          Semua ›
        </Link>
      </div>
      <ul className="mt-2 space-y-2">
        {live.slice(0, 5).map((c) => {
          const p = progressOf(c, day);
          const part = c.kind === "slots" && !p.log.done && scheduled(c, day) ? ` · ${p.log.slots.length} dari ${c.slots.length}` : "";
          return (
            <li key={c.id}>
              <button type="button" data-no-busy onClick={() => openFocus(c.id)} className="flex w-full items-center gap-2.5 text-left text-sm">
                <span className="text-lg">{c.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2">
                    <b className="truncate">{c.title}</b>
                    <span className="shrink-0 text-xs text-white/75">
                      {c.status === "done" ? "Selesai 🎉" : p.log.done ? "✓ Hari ini" : `Hari ${p.dayNo}/${c.goal_days}${part}`}
                    </span>
                  </span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/15">
                    <span className="block h-full rounded-full bg-gold" style={{ width: `${Math.max(2, p.pct)}%` }} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" data-no-busy onClick={() => openFocus()} className="mt-3 w-full rounded-xl bg-gold py-2.5 text-sm font-extrabold text-brand-deep">
        {done >= todays.length ? "Lihat hasil hari ini" : "Buka Mode Fokus"}
      </button>
    </section>
  );
}
