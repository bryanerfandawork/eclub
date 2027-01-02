"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Timer } from "lucide-react";
import { Info } from "@/components/info";
import { FocusStart } from "@/components/pomodoro/focus-start";
import { partInfo, type NextUp, type PartKey } from "@/lib/day-guide";
import { canTick, useTick } from "./use-tick";

const ICON: Record<NextUp["kind"], string> = { acara: "🗓️", pilih: "⭐", mimpi: "✨", tugas: "📌", tagihan: "🧾", pengingat: "🔔", acc: "✅", kebiasaan: "🌱", uang: "💰", syukur: "🙏", tutup: "🌙" };

/**
 * "Sekarang ngapain?" (Ridha, 1 Jan 2027): rujukan saat bingung harus mengerjakan apa. Selalu satu hal saja.
 * Datanya dari daftar yang sama dengan Hari ini dan makanan Teman Tumbuh.
 */
export function NowCard({ next, part, left, total, team = false, page = false, inner = false }: { next: NextUp[]; part: PartKey; /** Yang belum selesai hari ini. */ left: number; total: number; /** Ada urusan bersama orang lain hari ini. */ team?: boolean; /** Dipakai di halaman Panduan hari: tautan ke halamannya tidak perlu. */ page?: boolean; /** Bagian atas kartu gabungan di Hari ini. */ inner?: boolean }) {
  const [at, setAt] = useState(0);
  const { busy, tick, isDone } = useTick();
  const open = next.filter((i) => !isDone(i));
  const i = open[at % Math.max(1, open.length)];
  const p = partInfo(part, team);
  // Fokus dengan pomodoro hanya untuk pekerjaan yang memang butuh waktu.
  const focus = i && (i.kind === "tugas" || i.kind === "mimpi") && (i.tick?.t === "tugas" || i.tick?.t === "rencana") ? (i.tick.t === "tugas" ? ("task" as const) : ("plan" as const)) : null;
  return (
    <section id="sekarang" aria-label="Sekarang ngapain?" className={`scroll-mt-24 text-white ${inner ? "px-4 pt-4 pb-2" : "rounded-2xl bg-brand p-4 shadow-soft"}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold">Sekarang ngapain?<Info light title="Sekarang ngapain?">EClub melihat jam dan daftar Anda hari ini, lalu menunjukkan satu hal yang paling pas dikerjakan. Bukan jadwal yang kaku. Kalau sedang tidak bisa, tekan Yang lain dulu.</Info></h2>
        <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">{p.emoji} {p.label}</span>
      </div>
      {i ? (
        <>
          <div className="mt-3 flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl" aria-hidden>{ICON[i.kind]}</span>
            <p className="min-w-0 flex-1">
              <b className="block text-[17px] leading-snug break-words">{i.title}</b>
              <span className="mt-0.5 block text-[13px] leading-snug text-white/80">{i.why}{i.note && !i.why.includes(i.note) ? ` · ${i.note}` : ""}</span>
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {focus && <FocusStart kind={focus} id={i.id} workspaceId={i.href.match(/^\/tim\/([0-9a-f-]{36})\//)?.[1]} title={i.title} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-gold px-4 text-sm font-bold text-brand-deep"><Timer className="h-4 w-4" /> Mulai fokus</FocusStart>}
            {canTick(i) ? (
              <button type="button" data-no-busy disabled={busy} onClick={() => tick(i, true)} className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold ${focus ? "bg-white/15 text-white" : "bg-gold text-brand-deep"}`}><Check className="h-4 w-4" /> Selesai</button>
            ) : (
              <Link href={i.href} className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold ${focus ? "bg-white/15 text-white" : "bg-gold text-brand-deep"}`}>{i.kind === "pilih" ? "Pilih sekarang" : i.kind === "acara" ? "Buka acara" : i.kind === "pengingat" ? "Buka pengingat" : i.kind === "tutup" ? "Istirahat" : "Kerjakan"}</Link>
            )}
            {open.length > 1 && <button type="button" data-no-busy onClick={() => setAt((n) => n + 1)} className="min-h-11 px-1 text-sm font-semibold text-white/80">Yang lain dulu</button>}
          </div>
        </>
      ) : (
        <p className="mt-3 text-[15px] leading-relaxed">{total ? <><b>Semua sudah beres 🎉</b> Istirahat juga bagian dari bertumbuh.</> : <><b>Belum ada rencana hari ini.</b> Tulis satu hal kecil lewat tombol Tugas.</>}</p>
      )}
      {!page && (
        <Link href="/panduan-hari" className="mt-3 flex min-h-10 items-center justify-between border-t border-white/15 pt-2 text-[13px] font-semibold text-white/85">
          <span>{left > 0 ? `${left} hal lagi hari ini` : "Lihat hari Anda"}</span>
          <span>Panduan hari ›</span>
        </Link>
      )}
    </section>
  );
}

