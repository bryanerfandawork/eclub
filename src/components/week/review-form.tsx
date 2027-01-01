"use client";

import Link from "next/link";
import { useState } from "react";
import { saveReview } from "@/app/actions/review";
import { Info } from "@/components/info";
import { SubmitButton } from "@/components/submit-button";
import { notifySaved } from "@/components/step-bar";
import { useActionState } from "@/lib/action-state";
import { PREV_OK, type ReviewData } from "@/lib/week";

const MOODS = ["😞", "😕", "😐", "🙂", "🤩"];

/** Evaluasi mingguan: angka sudah terisi, cukup pilih satu fokus. Dipakai di pop-up Hari ini dan halaman Evaluasi. */
export function ReviewForm({ d, onSaved }: { d: ReviewData; onSaved?: () => void }) {
  const [state, action] = useActionState(async (p: Parameters<typeof saveReview>[0], fd: FormData) => {
    const r = await saveReview(p, fd);
    if (r?.message) {
      notifySaved();
      onSaved?.();
    }
    return r;
  }, undefined);
  const [focus, setFocus] = useState(d.saved?.focus ?? "");
  const [prev, setPrev] = useState(d.saved?.prev_ok ?? "");
  const [mood, setMood] = useState(d.saved?.mood ?? 0);
  return (
    <form action={action} className="space-y-4">
      {d.prev && (
        <div className="rounded-2xl bg-gold-soft/60 p-3">
          <p className="text-xs text-muted">Fokus kemarin berhasil?</p>
          <p className="font-bold text-heading">{d.prev}</p>
          <input type="hidden" name="prev_ok" value={prev} />
          <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Fokus kemarin berhasil?">
            {PREV_OK.map(([k, l, e]) => (
              <button key={k} type="button" data-no-busy aria-pressed={prev === k} onClick={() => setPrev(k)} className={`rounded-xl border px-2 py-2 text-xs font-semibold ${prev === k ? "border-brand bg-brand text-white" : "border-line bg-card text-heading"}`}>
                {e} {l}
              </button>
            ))}
          </div>
        </div>
      )}
      {d.numbers.length > 0 && (
        <div>
        <p className="label" data-info-title>
          Hasil minggu ini
          <Info title="Hasil minggu ini">Terisi sendiri: uang dari catatan Keuangan pribadi, uang usaha dari buku usaha Anda, tugas dari Hari ini dan Aktivitas, tabungan dari Mimpi, kebiasaan dari Tantangan, waktu fokus dari Pomodoro, dan pelajaran dari Kelas. Ada yang kurang? Catat di tempatnya, lalu angka di sini ikut berubah.</Info>
        </p>
        <dl className="divide-y divide-line rounded-2xl border border-line px-3">
          {d.numbers.map((n) => (
            <div key={n.label} className="flex items-center justify-between gap-3 py-2 text-sm">
              <dt className="text-muted">{n.emoji} {n.label}</dt>
              <dd className="font-bold text-heading"><Link href={n.href}>{n.value}</Link></dd>
            </div>
          ))}
        </dl>
        </div>
      )}
      <div>
        <div className="label">
          <label htmlFor="focus">Satu fokus untuk minggu {d.week > d.today ? "depan" : "ini"}</label>
          <Info title="Kenapa hanya satu fokus?">Satu hal lebih mudah selesai daripada lima sekaligus. Sarannya diambil dari target, catatan uang, dan rencana Anda. Fokus yang dipilih tampil di Hari ini, lalu minggu berikutnya EClub bertanya apakah berhasil.</Info>
        </div>
        {d.ideas.length > 0 && (
          <div className="mb-2 space-y-2">
            {d.ideas.map((i) => (
              <button key={i.text} type="button" data-no-busy aria-pressed={focus === i.text} onClick={() => setFocus(i.text)} className={`block w-full rounded-xl border px-3 py-2 text-left text-sm ${focus === i.text ? "border-brand bg-brand/5 ring-1 ring-brand" : "border-line bg-card"}`}>
                <b className="block text-heading">{i.text}</b>
                <span className="text-xs text-muted">{i.why}</span>
              </button>
            ))}
          </div>
        )}
        <input id="focus" name="focus" maxLength={160} className="input" value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="Atau tulis sendiri" />
      </div>
      <details open={!!(d.saved?.win || d.saved?.fix)}>
        <summary className="cursor-pointer text-xs font-semibold text-brand">Tambah catatan (boleh dilewati)</summary>
        <div className="mt-3 space-y-3">
          <input type="hidden" name="mood" value={mood || ""} />
          <div className="flex gap-2" role="group" aria-label="Perasaan minggu ini">
            {MOODS.map((e, i) => (
              <button key={e} type="button" data-no-busy aria-pressed={mood === i + 1} onClick={() => setMood(i + 1)} className={`grid h-10 w-10 place-items-center rounded-full text-xl ${mood === i + 1 ? "bg-gold-soft ring-2 ring-gold" : "opacity-60"}`}>
                {e}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="label">Apa yang berhasil?</span>
            <textarea name="win" rows={2} maxLength={500} defaultValue={d.saved?.win} className="input resize-y" />
          </label>
          <label className="block">
            <span className="label">Apa yang mau diperbaiki?</span>
            <textarea name="fix" rows={2} maxLength={500} defaultValue={d.saved?.fix} className="input resize-y" />
          </label>
        </div>
      </details>
      {state?.error && <p className="text-xs text-danger">{state.error}</p>}
      {state?.message && <p className="text-sm font-semibold text-success">{state.message}</p>}
      <SubmitButton className="btn-primary w-full py-3">{d.saved ? "Simpan perubahan" : "Simpan fokus"}</SubmitButton>
    </form>
  );
}
