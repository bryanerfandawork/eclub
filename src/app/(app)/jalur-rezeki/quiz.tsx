"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { submitJalur } from "@/app/actions/jalur";
import { JALUR, JALUR_NOTE, OFTEN, PAIRS, PATHS, PRACTICE, ROUNDS } from "@/lib/jalur/data";

const PER_ROUND = PATHS.length / 2;

export function JalurQuiz() {
  const router = useRouter();
  const [started, setStarted] = useState(false);
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<number[]>(Array(PAIRS.length).fill(-1));
  const [often, setOften] = useState<number[]>(Array(PATHS.length).fill(0));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!started)
    return (
      <div className="card mx-auto max-w-2xl animate-rise p-6 sm:p-10">
        <p className="eyebrow">28 pilihan · sekitar 5 menit</p>
        <h2 className="mt-2 text-2xl font-bold text-heading">Pekerjaan mana yang paling menghidupkan Anda?</h2>
        <ul className="mt-4 space-y-2 text-[15px] leading-relaxed text-ink">
          <li>• Setiap nomor berisi dua pilihan. Tekan yang <b>lebih Anda sukai</b>.</li>
          <li>• Dua-duanya cocok? Pilih yang lebih dulu terasa di hati.</li>
          <li>• Jawab apa adanya, bukan yang terdengar paling hebat. Semua jalur sama baiknya.</li>
          <li>• Belum punya usaha? Tetap bisa. Bayangkan saja.</li>
        </ul>
        <button onClick={() => setStarted(true)} className="btn-primary mt-7 w-full py-3 sm:w-auto sm:px-10">
          Mulai tes
        </button>
        <p className="mt-4 text-xs leading-relaxed text-muted">{JALUR_NOTE}</p>
      </div>
    );

  const last = i >= PAIRS.length;
  const pick = (v: number) => {
    const next = [...picks];
    next[i] = v;
    setPicks(next);
    const at = i;
    setTimeout(() => setI((n) => (n === at ? n + 1 : n)), 180);
  };
  const send = () =>
    start(async () => {
      setError(null);
      const res = await submitJalur({ picks, often });
      if (res.error) setError(res.error);
      else router.push("/jalur-rezeki?hasil=1");
    });

  const done = last ? PAIRS.length + often.filter(Boolean).length : i;
  const pair = last ? null : PAIRS[i];
  const round = pair ? ROUNDS[pair.round] : null;

  return (
    <div className="mx-auto max-w-2xl animate-rise">
      <div className="mb-4 flex items-center justify-between text-sm text-muted">
        <button onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0 || pending} className="flex min-h-11 items-center gap-1 disabled:opacity-0">
          <ArrowLeft className="h-4 w-4" /> Kembali
        </button>
        <span>{last ? "Bagian terakhir" : `Nomor ${i + 1} dari ${PAIRS.length}`}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(done / (PAIRS.length + PATHS.length)) * 100}%` }} />
      </div>

      {pair && round ? (
        <div key={i} className="card mt-5 animate-rise p-5 sm:p-7">
          <p className="eyebrow">Situasi {pair.round + 1} dari {ROUNDS.length} · {(i % PER_ROUND) + 1}/{PER_ROUND}</p>
          <h2 className="mt-1 text-lg font-bold text-heading">{round.q}</h2>
          <div className="mt-5 space-y-3">
            {[pair.a, pair.b].map((k, v) => (
              <div key={k}>
                {v === 1 && <p className="mb-3 text-center text-xs font-semibold text-muted">atau</p>}
                <button
                  onClick={() => pick(v)}
                  aria-pressed={picks[i] === v}
                  className={`min-h-[72px] w-full rounded-2xl border-2 px-5 py-4 text-left text-[16px] font-semibold transition active:scale-[.98] ${picks[i] === v ? "border-brand bg-gold-soft text-brand" : "border-line bg-white text-heading hover:border-gold"}`}
                >
                  {round.s[k]}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="card mt-5 animate-rise p-5 sm:p-7">
          <h2 className="text-lg font-bold text-heading">Sebulan terakhir, seberapa sering Anda melakukan ini?</h2>
          <p className="mt-1 text-sm text-muted">Di usaha, pekerjaan, atau rumah. Jawaban ini dibandingkan dengan yang Anda sukai.</p>
          <div className="mt-5 space-y-5">
            {PATHS.map((k, n) => (
              <fieldset key={k}>
                <legend className="text-[15px] font-semibold text-heading">{JALUR[k].emoji} {PRACTICE[k]}</legend>
                <div className="mt-2 grid grid-cols-5 gap-1.5">
                  {OFTEN.map((label, v) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setOften((s) => s.map((x, j) => (j === n ? v + 1 : x)))}
                      aria-pressed={often[n] === v + 1}
                      className={`min-h-12 rounded-xl border px-1 py-1.5 text-[11px] leading-tight font-semibold transition ${often[n] === v + 1 ? "border-brand bg-brand text-white" : "border-line bg-white text-muted hover:border-gold"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          {error && <p className="mt-4 text-sm text-danger" role="alert">{error}</p>}
          <button onClick={send} disabled={pending || often.some((x) => !x)} className="btn-primary mt-6 w-full py-3 disabled:opacity-50">
            {pending ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyusun peta Anda…</> : "Lihat hasil"}
          </button>
        </div>
      )}
    </div>
  );
}
