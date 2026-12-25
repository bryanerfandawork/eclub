"use client";

import { useState } from "react";

export type CalcPlan = { key: string; label: string; paid: number };

const idr = (v: number) => `Rp${v.toLocaleString("id-ID")}`;

/** Hitungan komisi langsung untuk calon affiliate. Sengaja tanpa Bonus Bertumbuh supaya angkanya tidak menjanjikan. */
export function KomisiCalc({ plans, rate }: { plans: CalcPlan[]; rate: number }) {
  const [key, setKey] = useState(plans[0]?.key);
  const [n, setN] = useState(3);
  const p = plans.find((x) => x.key === key) ?? plans[0];
  if (!p) return null;
  const per = Math.floor((p.paid * rate) / 100);
  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Paket yang dibeli teman">
        {plans.map((x) => (
          <button
            key={x.key}
            type="button"
            aria-pressed={x.key === p.key}
            onClick={() => setKey(x.key)}
            className={`rounded-full border px-3.5 py-2 text-sm font-semibold transition ${x.key === p.key ? "border-brand bg-brand text-white" : "border-line bg-white text-heading hover:border-gold"}`}
          >
            {x.label}
          </button>
        ))}
      </div>
      <label className="mt-5 block text-sm">
        <span className="text-muted">Teman yang membeli lewat Anda</span>
        <b className="float-right text-heading">{n} orang</b>
        <input type="range" min={1} max={20} value={n} onChange={(e) => setN(Number(e.target.value))} className="mt-3 w-full accent-[#8B2220]" />
      </label>
      <p className="mt-4 text-sm text-muted">
        Setiap teman membayar {idr(p.paid)}, Anda mendapat {idr(per)}.
      </p>
      <p className="mt-3 flex items-end justify-between gap-3 rounded-xl bg-gold-soft px-4 py-3">
        <span className="text-sm font-semibold text-heading">Komisi affiliate Anda</span>
        <span className="text-2xl font-bold text-brand" aria-live="polite">{idr(per * n)}</span>
      </p>
      <p className="mt-3 text-xs leading-relaxed text-muted">Contoh hitungan dari harga setelah kupon, bukan janji penghasilan. Hasil Anda bergantung pada berapa teman yang benar-benar membeli.</p>
    </div>
  );
}
