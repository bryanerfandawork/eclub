"use client";

import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle } from "lucide-react";
import { PART_KEYS, clock, partInfo, type GuideItem, type PartKey } from "@/lib/day-guide";
import { canTick, useTick } from "./use-tick";

/** Empat bagian hari. Yang sedang berjalan terbuka, yang lain dilipat supaya tidak terasa penuh. */
export function GuideParts({ list, part, starts }: { list: GuideItem[]; part: PartKey; starts: number[] }) {
  const { busy, tick, isDone } = useTick();
  const team = list.some((i) => i.part === "tim" && i.kind !== "mimpi");
  return (
    <div className="space-y-3">
      {PART_KEYS.map((k, n) => {
        const items = list.filter((i) => i.part === k).sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || Number(!!b.pick) - Number(!!a.pick) || (a.from ?? 9999) - (b.from ?? 9999));
        const count = items.filter((i) => i.kind !== "acara");
        const done = count.filter(isDone).length;
        const now = k === part;
        const info = partInfo(k, team);
        return (
          <details key={k} open={now} className={`group card px-4 ${now ? "border-gold ring-2 ring-gold/25" : ""}`}>
            <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
              <span className="text-2xl" aria-hidden>{info.emoji}</span>
              <span className="min-w-0 flex-1">
                <b className="block text-heading">{info.label} {now && <span className="ml-1 rounded-full bg-gold-soft px-2 py-0.5 text-[11px] text-brand">sekarang</span>}</b>
                <span className="block text-xs text-muted">mulai {clock(starts[n])} · {info.what}</span>
              </span>
              {count.length > 0 && <span className={`shrink-0 text-xs font-bold ${done === count.length ? "text-success" : "text-muted"}`}>{done === count.length ? "✓" : `${done}/${count.length}`}</span>}
              <ChevronRight className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-90" />
            </summary>
            <ul className="divide-y divide-line border-t border-line pb-1">
              {items.map((i) => {
                const d = isDone(i);
                const text = (
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm break-words ${d ? "text-muted line-through" : "text-ink"}`}>{i.pick && "⭐ "}{i.kind === "mimpi" && "✨ "}{i.title}</span>
                    {(i.note || i.late) && <span className="block text-xs text-muted">{[i.late && "tertunda", i.note].filter(Boolean).join(" · ")}</span>}
                  </span>
                );
                return (
                  <li key={i.id}>
                    {canTick(i) ? (
                      <button type="button" data-no-busy disabled={busy} onClick={() => tick(i, !d)} aria-pressed={d} className="flex min-h-12 w-full items-center gap-3 py-2 text-left">
                        {d ? <CheckCircle2 className="h-6 w-6 shrink-0 text-success" /> : <Circle className="h-6 w-6 shrink-0 text-line" strokeWidth={2.2} />}
                        {text}
                      </button>
                    ) : (
                      <Link href={i.href} className="flex min-h-12 items-center gap-3 py-2">
                        {i.kind === "acara" ? <span className="w-6 shrink-0 text-center" aria-hidden>🗓️</span> : d ? <CheckCircle2 className="h-6 w-6 shrink-0 text-success" /> : <Circle className="h-6 w-6 shrink-0 text-line" strokeWidth={2.2} />}
                        {text}
                        <span className="shrink-0 text-xs font-semibold text-brand">Buka ›</span>
                      </Link>
                    )}
                  </li>
                );
              })}
              {items.length === 0 && <li className="py-3 text-sm text-muted">Kosong. Ruang untuk bernapas juga perlu.</li>}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
