"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { repeatChallenge, saveReview, type ChallengeResult } from "@/app/actions/challenge";
import { diaryToLinimasa, saveDiaryEntry } from "@/app/actions/diary";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { DURATIONS, FEELS, durLabel, type Challenge } from "@/lib/challenge";
import type { Review } from "@/lib/challenge-review";

const offline = () => ({ ok: false, error: "Koneksi terputus. Coba lagi." }) as ChallengeResult;

/** Setelah tantangan ditutup: perasaan, yang berubah, dan rencana selanjutnya. Semuanya boleh dikosongkan. */
export function ReviewForm({ id, review }: { id: string; review: Review }) {
  const router = useRouter();
  const [feel, setFeel] = useState(review.feel_after ?? null);
  const [impact, setImpact] = useState(review.impact ?? "");
  const [plan, setPlan] = useState(review.plan ?? "");
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const r = await saveReview(id, { feel, impact, plan }).catch(offline);
      if (!r.ok) return toast(r.error ?? "Coba lagi sebentar.", "error");
      toast("Evaluasimu tersimpan.");
      router.refresh();
    });
  return (
    <section className="card p-5">
      <h2 className="font-bold text-heading">Menurutmu sendiri</h2>
      <p className="mt-3 text-sm font-semibold text-heading">Bagaimana perasaanmu setelah menjalaninya?</p>
      <div className="mt-2 flex justify-between gap-1">
        {FEELS.map((f, i) => (
          <button key={f} type="button" data-no-busy aria-label={`Perasaan ${i + 1} dari 5`} aria-pressed={feel === i + 1} onClick={() => setFeel(i + 1)} className={`grid h-11 flex-1 place-items-center rounded-xl text-2xl ${feel === i + 1 ? "bg-gold-soft ring-2 ring-gold" : feel ? "opacity-50" : ""}`}>
            {f}
          </button>
        ))}
      </div>
      <label className="mt-3 block text-sm font-semibold text-heading">
        Apa yang terasa berubah?
        <textarea value={impact} onChange={(e) => setImpact(e.target.value)} maxLength={500} rows={2} placeholder="Misalnya: lebih tenang, uang lebih terjaga" className="input mt-1.5 font-normal" />
      </label>
      <label className="mt-3 block text-sm font-semibold text-heading">
        Rencanaku selanjutnya
        <textarea value={plan} onChange={(e) => setPlan(e.target.value)} maxLength={500} rows={2} placeholder="Misalnya: lanjut 66 hari, siapkan baju olahraga malam sebelumnya" className="input mt-1.5 font-normal" />
      </label>
      <button type="button" data-no-busy disabled={pending} onClick={save} className="btn-primary mt-3 w-full disabled:opacity-60">
        {pending ? "Menyimpan…" : "Simpan evaluasi"}
      </button>
    </section>
  );
}

/** Simpan ceritanya ke Diary, atau bagikan ke Linimasa. Ibadah tidak pernah ditawari dibagikan. */
export function KeepStory({ text, timeline }: { text: string; timeline: boolean }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string[]>([]);
  const run = (k: string, ok: string, f: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await f().catch(offline);
      if (!r.ok) return toast(r.error ?? "Coba lagi sebentar.", "error");
      setDone((d) => [...d, k]);
      toast(ok);
    });
  return (
    <section className="card p-5">
      <h2 className="font-bold text-heading">Simpan ceritanya</h2>
      <p className="mt-2 rounded-xl bg-paper px-3 py-2.5 text-sm whitespace-pre-line text-heading">{text}</p>
      <div className={`mt-3 grid gap-2 ${timeline ? "grid-cols-2" : ""}`}>
        <button type="button" data-no-busy disabled={pending || done.includes("d")} onClick={() => run("d", "Tersimpan di Diary 📖", () => saveDiaryEntry({ title: "Ceritaku setelah tantangan", body: text }))} className="btn-ghost disabled:opacity-60">
          {done.includes("d") ? "✓ Ada di Diary" : "📖 Simpan ke Diary"}
        </button>
        {timeline && (
          <button
            type="button"
            data-no-busy
            disabled={pending || done.includes("l")}
            onClick={async () => {
              if (await askConfirm("Bagikan cerita ini ke teman dekatmu di Linimasa?", "Ya, bagikan")) run("l", "Dibagikan ke Linimasa 💛", () => diaryToLinimasa(text));
            }}
            className="btn-ghost disabled:opacity-60"
          >
            {done.includes("l") ? "✓ Dibagikan" : "💛 Bagikan"}
          </button>
        )}
      </div>
    </section>
  );
}

/** Mulai lagi tantangan yang sudah ditutup dengan lama (dan target) baru. Riwayat lama tidak berubah. */
export function RepeatBox({ c, days: d0, maxDays, locked }: { c: Pick<Challenge, "id" | "title" | "kind" | "unit" | "target">; days: number; maxDays: number | null; /** Tantangan buatan sendiri di paket Gratis. */ locked: boolean }) {
  const router = useRouter();
  const [days, setDays] = useState(d0);
  const [target, setTarget] = useState(String(c.target ?? ""));
  const [pending, start] = useTransition();
  const opts = [...new Set([...DURATIONS, d0])].filter((d) => maxDays === null || d <= maxDays).sort((a, b) => a - b);
  const go = () =>
    start(async () => {
      const r = await repeatChallenge(c.id, { days, target: c.kind === "number" ? Number(target) : undefined }).catch(offline);
      if (!r.ok || !r.id) return toast(r.error ?? "Coba lagi sebentar.", "error");
      toast("Lembar baru dimulai. Semangat!");
      router.push(`/tantangan/${r.id}`);
      router.refresh();
    });
  return (
    <section className="card p-5">
      <h2 className="font-bold text-heading">Jalani lagi</h2>
      {locked ? (
        <p className="mt-1 text-sm text-muted">
          Tantangan buatan sendiri bisa dimulai lagi di Plus.{" "}
          <Link href="/fitur-plus" className="font-semibold text-brand">Lihat Plus ›</Link>
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">Pilih lamanya. Riwayat yang ini tetap tersimpan.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {opts.map((d) => (
              <button key={d} type="button" data-no-busy aria-pressed={days === d} onClick={() => setDays(d)} className={`rounded-full px-3.5 py-2 text-sm font-semibold ${days === d ? "bg-brand text-white" : "bg-paper text-heading"}`}>
                {durLabel(d)}
              </button>
            ))}
          </div>
          {c.kind === "number" && (
            <label className="mt-3 block text-sm font-semibold text-heading">
              Target per hari ({c.unit})
              <input inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^\d.]/g, ""))} className="input mt-1.5 font-normal" />
            </label>
          )}
          <button type="button" data-no-busy disabled={pending || (c.kind === "number" && !(Number(target) > 0))} onClick={go} className="btn-gold mt-3 w-full disabled:opacity-60">
            {pending ? "Menyiapkan…" : `Mulai lagi ${durLabel(days)}`}
          </button>
        </>
      )}
    </section>
  );
}
