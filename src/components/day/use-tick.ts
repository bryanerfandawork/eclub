"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { tickPlan } from "@/app/actions/feed";
import { cheerToast, toast } from "@/components/toast";
import { passGeo } from "@/lib/geo-client";
import type { GuideItem } from "@/lib/day-guide";

/** Cukup satu ketukan: bukan isian laporan, bukan beberapa waktu sehari. */
export const canTick = (i: GuideItem) => !!i.tick && !i.tick.opens && !i.tick.parts;

/** Mencentang lewat jalur yang sama dengan Taman (tickPlan), jadi semua halaman ikut berubah. */
export function useTick() {
  const router = useRouter();
  const [busy, go] = useTransition();
  const [set, mark] = useState<Record<string, boolean>>({});
  const tick = (i: GuideItem, on: boolean) => {
    if (!i.tick || busy) return;
    go(async () => {
      if (on && i.geo && !(await passGeo("ws", i.geo))) return;
      mark((s) => ({ ...s, [i.id]: on }));
      const r = await tickPlan(i.tick!.t, i.id, on, { value: i.tick!.value }).catch(() => ({ ok: false, error: "Tidak ada sambungan. Coba lagi." }));
      if (!r.ok) {
        mark((s) => ({ ...s, [i.id]: !on }));
        return toast(r.error ?? "Belum tersimpan. Coba lagi sebentar.", "error");
      }
      if (on) cheerToast(i.kind === "kebiasaan" ? "kebiasaan" : "rencana");
      router.refresh();
    });
  };
  return { busy, tick, isDone: (i: GuideItem) => set[i.id] ?? i.done };
}
