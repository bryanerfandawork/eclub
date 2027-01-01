"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { savePicks } from "@/app/actions/day-guide";
import { Info } from "@/components/info";
import { toast } from "@/components/toast";
import { MAX_PICKS, type DayChoice } from "@/lib/day-guide";

/** Pilih 1 sampai 3 hal penting. Yang dipilih muncul lebih dulu di "Sekarang ngapain?". */
export function Picks({ choices, picks, kept }: { choices: DayChoice[]; picks: string[]; /** Yang dipilih dan sudah selesai. */ kept: DayChoice[] }) {
  const [mine, setMine] = useState(picks);
  const [busy, go] = useTransition();
  const router = useRouter();
  const all = [...choices, ...kept.filter((k) => !choices.some((c) => c.id === k.id))];
  const same = mine.length === picks.length && mine.every((x) => picks.includes(x));
  const full = mine.length >= MAX_PICKS;
  return (
    <section id="penting" className="card scroll-mt-24 p-4">
      <h2 className="font-bold text-heading">Hal penting hari ini<Info title="Hal penting hari ini">Pilih 1 sampai 3 saja, dan usahakan satu untuk mimpi. Kalau semuanya penting, tidak ada yang benar-benar penting. Yang dipilih selalu ditawarkan lebih dulu.</Info></h2>
      {all.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Belum ada rencana atau tugas hari ini. Tulis dulu di Hari ini, lalu pilih yang paling penting.</p>
      ) : (
        <>
          <p className="mt-0.5 text-sm text-muted">{mine.length ? `${mine.length} dari ${MAX_PICKS} dipilih` : "Kalau hari ini cuma bisa menyelesaikan 3 hal, apa saja?"}</p>
          <ul className="mt-2 divide-y divide-line">
            {all.map((c) => {
              const on = mine.includes(c.id);
              return (
                <li key={c.id}>
                  <button type="button" data-no-busy aria-pressed={on} disabled={busy || (!on && full)} onClick={() => setMine((s) => (on ? s.filter((x) => x !== c.id) : [...s, c.id]))} className="flex min-h-12 w-full items-center gap-3 py-2 text-left disabled:opacity-45">
                    <Star className={`h-6 w-6 shrink-0 ${on ? "fill-gold text-gold" : "text-line"}`} />
                    <span className="min-w-0 flex-1"><span className="block text-sm break-words text-ink">{c.dream && "✨ "}{c.title}</span>{c.note && <span className="block text-xs text-muted">{c.note}</span>}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!same && (
            <button
              type="button"
              data-no-busy
              disabled={busy}
              className="btn-primary mt-3 w-full py-3"
              onClick={() =>
                go(async () => {
                  const r = await savePicks(mine).catch(() => ({ error: "Tidak ada sambungan. Coba lagi." }));
                  if ("error" in r && r.error) return toast(r.error, "error");
                  toast("Tersimpan. Mulai dari yang pertama ✓");
                  router.refresh();
                })
              }
            >
              {busy ? "Menyimpan…" : "Simpan pilihan"}
            </button>
          )}
        </>
      )}
    </section>
  );
}
