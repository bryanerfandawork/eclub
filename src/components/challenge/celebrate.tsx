"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { closeChallenge } from "@/app/actions/challenge";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { toast } from "@/components/toast";
import type { AvatarConfig } from "@/lib/avatar";
import { FEELS, durLabel, nextGoal, type Challenge } from "@/lib/challenge";

const COLORS = ["#c6a15b", "#f4ecdc", "#ffffff", "#e8b954"];

/** Perayaan satu tantangan yang selesai: perasaan & dampak, lalu pilih langkah berikutnya. Yang lain tetap berjalan. */
export function Celebrate({ c, a, first, maxDays, others, onDone }: { c: Challenge; a: AvatarConfig; first: string; maxDays: number | null; others: number; onDone: () => void }) {
  const router = useRouter();
  const [feel, setFeel] = useState<number | null>(null);
  const [impact, setImpact] = useState("");
  const [full, setFull] = useState("");
  const [pending, start] = useTransition();
  const goal = nextGoal(c.goal_days);
  const canExtend = maxDays === null || goal <= maxDays;
  const go = (next: "extend" | "habit" | "end") =>
    start(async () => {
      const r = await closeChallenge(c.id, { next, goal, feel, impact }).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof closeChallenge>>);
      if (!r.ok && r.full) return setFull(r.error ?? "");
      if (!r.ok) return toast(r.error ?? "Coba lagi sebentar.", "error");
      toast(next === "extend" ? `Lanjut ke ${durLabel(goal)}. Hitunganmu diteruskan!` : next === "habit" ? "Sekarang jadi kebiasaan tetapmu 🌱" : "Tersimpan di riwayat. Ini evaluasinya.");
      onDone();
      if (next !== "extend") router.push(`/tantangan/${c.id}#evaluasi`);
      router.refresh();
    });
  return (
    <div className="text-center">
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
        {Array.from({ length: 24 }, (_, i) => (
          <span key={i} className="av-confetti absolute top-0 h-3 w-2 rounded-sm" style={{ left: `${(i * 37) % 100}%`, background: COLORS[i % 4], animationDelay: `${(i % 8) * 0.18}s` }} />
        ))}
      </div>
      <p className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">Tantangan selesai</p>
      <h2 className="mt-1 text-2xl font-extrabold">Selamat{first ? `, ${first}` : ""}! 🎉</h2>
      <p className="mt-1 text-sm text-white/85">
        {c.goal_days} hari <b className="text-gold">{c.emoji} {c.title}</b> sudah kamu jalani.
      </p>
      <div className="av-hop mx-auto mt-3 w-fit">
        <TemanTumbuh a={a} mood="girang" size={120} />
      </div>
      <div className="mt-3 rounded-3xl bg-white/10 p-4 text-left">
        <p className="text-sm font-bold">Bagaimana perasaanmu sekarang?</p>
        <div className="mt-2 flex justify-between gap-1">
          {FEELS.map((f, i) => (
            <button key={f} type="button" data-no-busy aria-label={`Perasaan ${i + 1} dari 5`} aria-pressed={feel === i + 1} onClick={() => setFeel(i + 1)} className={`grid h-11 flex-1 place-items-center rounded-xl text-2xl ${feel === i + 1 ? "scale-110 bg-gold/30 ring-2 ring-gold" : feel ? "opacity-50" : ""}`}>
              {f}
            </button>
          ))}
        </div>
        {feel && c.feel_before ? <p className="mt-2 text-xs text-white/75">Waktu mulai: {FEELS[c.feel_before - 1]} Sekarang: {FEELS[feel - 1]}</p> : null}
        <label className="mt-3 block text-sm font-bold">
          Apa yang terasa berubah?
          <textarea value={impact} onChange={(e) => setImpact(e.target.value)} maxLength={500} rows={2} placeholder="Boleh singkat, misalnya: lebih tenang, uang lebih terjaga" className="mt-1.5 w-full rounded-xl bg-white/10 px-3 py-2.5 text-sm font-normal text-white outline-none placeholder:text-white/50" />
        </label>
      </div>
      <div className="mt-4 space-y-2">
        <button type="button" data-no-busy disabled={pending} onClick={() => go("habit")} className="w-full rounded-2xl bg-gold py-3 text-base font-extrabold text-brand-deep disabled:opacity-60">
          Jadikan kebiasaan tetap
          <span className="block text-xs font-semibold opacity-75">Tanpa batas hari, cukup dicentang di Hari ini</span>
        </button>
        {full && (
          <p className="rounded-2xl bg-white/10 px-4 py-3 text-left text-sm">
            {full}{" "}
            <Link href="/tantangan#kebiasaan" onClick={onDone} className="font-semibold text-gold underline">
              Atur kebiasaan
            </Link>
          </p>
        )}
        <div className={`grid gap-2 ${canExtend ? "grid-cols-2" : ""}`}>
          {canExtend && (
            <button type="button" data-no-busy disabled={pending} onClick={() => go("extend")} className="rounded-2xl bg-white/15 py-3 text-sm font-bold disabled:opacity-60">
              Lanjut sampai {durLabel(goal)}
            </button>
          )}
          <button type="button" data-no-busy disabled={pending} onClick={() => go("end")} className="rounded-2xl bg-white/15 py-3 text-sm font-bold disabled:opacity-60">
            Cukup sampai di sini
          </button>
        </div>
        {canExtend && goal === 66 && <p className="text-xs text-white/70">Rata-rata orang butuh sekitar 66 hari sampai kebiasaan terasa otomatis.</p>}
        {others > 0 && <p className="text-xs text-white/70">{others} tantangan lain tetap berjalan seperti biasa.</p>}
      </div>
    </div>
  );
}
