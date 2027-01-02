"use client";

import { Moon } from "lucide-react";
import type { FeedPlan } from "@/lib/feed-plan";
import { REST_EVENT } from "@/lib/rest";

const rest = () => window.dispatchEvent(new Event(REST_EVENT));

/**
 * "Tutup hari ini" (Ridha, 1 Jan 2027): untuk malam saat jadwalnya memang tidak selesai. Di sini hanya tombolnya.
 * Pilihan tugas yang pindah ke besok, layar istirahat, dan membuka harinya lagi ada di components/rest/rest-night.tsx.
 */
export function CloseDay({ plan, closed, name }: { plan: FeedPlan; closed: boolean; name: string }) {
  const passed = plan.kebiasaan.items.filter((i) => !i.done).length;
  if (closed)
    return (
      <div id="tutup-hari" className="mt-3 flex scroll-mt-24 items-center gap-3 rounded-2xl bg-white p-3.5 text-ink shadow-soft">
        <span className="text-xl" aria-hidden>🌙</span>
        <p className="min-w-0 flex-1 text-sm">
          <b className="block text-heading">Hari ini sudah ditutup</b>
          <span className="text-xs text-muted">{passed ? `${passed} kebiasaan lewat hari ini. Tidak apa-apa, besok mulai lagi.` : "Selamat istirahat. Besok mulai lagi."}</span>
        </p>
        <button type="button" data-no-busy onClick={rest} className="min-h-11 shrink-0 px-2 text-xs font-semibold text-brand">Tidurkan {name}</button>
      </div>
    );
  return (
    <button id="tutup-hari" type="button" data-no-busy onClick={rest} className="mt-3 flex min-h-12 w-full scroll-mt-24 items-center justify-center gap-2 rounded-2xl bg-white/90 text-sm font-bold text-heading shadow-soft">
      <Moon className="h-4 w-4" /> Tutup hari ini, lalu istirahat
    </button>
  );
}
