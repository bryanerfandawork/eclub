"use client";

import Link from "next/link";
import { useState } from "react";
import { saveFocus } from "@/app/actions/dream-daily";
import type { FormState } from "@/app/actions/auth";
import { Info } from "@/components/info";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { useActionState } from "@/lib/action-state";
import { jam, MOMENTS, MOMENT_KEYS, type DreamFocus, type Moment } from "@/lib/dream-daily";
import type { TrailDay } from "@/lib/dream-daily-server";

/** Halaman mimpi: jadikan mimpi utama, pilih waktu luang, uang per hari, pengingat, dan lihat jejaknya. */
export function DreamDailyCard({ id, main, focus, need, money, full, trail }: { id: string; /** Ini mimpi utamanya. */ main: boolean; focus: DreamFocus | null; need: number | null; /** Mimpi ini punya target dana. */ money: boolean; /** Plus: pengingat dan jejak 30 hari. */ full: boolean; trail: TrailDay[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveFocus, undefined);
  const [moment, setMoment] = useState<Moment | "">(focus?.moment ?? "");
  const active = trail.filter((t) => t.step || t.saved).length;
  return (
    <section id="harian" className="card scroll-mt-24 p-5 lg:p-6">
      <h2 className="font-bold text-heading">Mimpi ini setiap hari<Info title="Mimpi ini setiap hari">Mimpi utama tampil di Hari ini. Setiap hari cukup satu langkah kecil dan sedikit uang, diselipkan di kesibukan Anda. Hari yang terlewat tidak mengurangi apa pun.</Info></h2>
      {!main ? (
        <form action={action} className="mt-3">
          <input type="hidden" name="dream_id" value={id} />
          <p className="text-sm text-muted">Mimpi utama Anda sekarang mimpi yang lain. Satu mimpi dulu supaya lebih cepat terwujud.</p>
          <SubmitButton className="btn-primary mt-3 w-full">Jadikan mimpi utama</SubmitButton>
          {state?.error && <p className="mt-2 text-xs text-danger" role="alert">{state.error}</p>}
        </form>
      ) : (
        <form action={action} className="mt-3 space-y-4">
          <input type="hidden" name="dream_id" value={id} />
          <input type="hidden" name="moment" value={moment} />
          <div>
            <p className="label">Kapan biasanya ada 10 menit?</p>
            <div className="grid grid-cols-2 gap-2">
              {MOMENT_KEYS.map((k) => (
                <button key={k} type="button" data-no-busy aria-pressed={moment === k} onClick={() => setMoment(k)} className={`min-h-11 rounded-xl border px-2 text-left text-xs font-semibold ${moment === k ? "border-brand bg-brand text-white" : "border-line text-heading"}`}>
                  {MOMENTS[k].emoji} {MOMENTS[k].label}
                </button>
              ))}
            </div>
          </div>
          {money && (
            <div>
              <label className="label" htmlFor="per-hari">Sisihkan per hari <span className="font-normal text-muted">(mulai kecil saja)</span></label>
              <MoneyInput id="per-hari" name="amount" defaultValue={focus?.amount ?? 0} placeholder="10.000" />
              {need ? <p className="mt-1 text-xs text-muted">Supaya tepat waktu, hitungannya Rp{need.toLocaleString("id-ID")} per hari.</p> : null}
            </div>
          )}
          {full ? (
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="hidden" name="remind" value="0" />
              <input type="checkbox" name="remind" value="1" defaultChecked={focus?.remind} className="h-5 w-5 shrink-0 accent-brand" />
              <span>Ingatkan di HP{moment ? ` jam ${jam(MOMENTS[moment].at)} WIB` : ""}</span>
            </label>
          ) : (
            <Link href="/fitur-plus" className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-gold/60 px-3 text-sm text-heading">
              <span className="flex-1">🔒 Ingatkan di HP pada waktu itu</span>
              <b className="text-brand">Plus ›</b>
            </Link>
          )}
          {state?.error && <p className="text-xs text-danger" role="alert">{state.error}</p>}
          {state?.message && <p className="text-xs font-semibold text-success">{state.message}</p>}
          <SubmitButton className="btn-primary w-full">Simpan</SubmitButton>
        </form>
      )}
      <div className="mt-5 border-t border-line pt-4">
        <p className="text-sm font-semibold text-heading">{active ? `${active} dari ${trail.length} hari terakhir bergerak` : "Jejaknya mulai dari hari ini"}</p>
        <div className="mt-2 flex flex-wrap gap-1.5" role="img" aria-label={`${active} dari ${trail.length} hari ada langkah atau tabungan`}>
          {trail.map((t) => (
            <span key={t.day} title={t.day} className={`h-4 w-4 rounded-full ${t.step && t.saved ? "bg-brand" : t.step || t.saved ? "bg-gold" : "bg-line/60"}`} />
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Emas = langkah atau tabungan. Merah = keduanya.</p>
        {!full && <Link href="/fitur-plus" className="mt-1 inline-block text-xs font-semibold text-brand">🔒 Lihat jejak 30 hari dengan Plus ›</Link>}
      </div>
    </section>
  );
}
