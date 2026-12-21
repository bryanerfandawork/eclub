"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, Check } from "lucide-react";

/** "Ini aku banget": pembaca mencentang keluhan yang ia rasakan (tidak disimpan ke mana pun). */
export function PainCheck({ items, nama = "Rina" }: { items: string[]; nama?: string }) {
  const [on, setOn] = useState<boolean[]>(() => items.map(() => false));
  const n = on.filter(Boolean).length;
  return (
    <div>
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {items.map((t, i) => (
          <li key={t}>
            <button
              type="button"
              aria-pressed={on[i]}
              onClick={() => setOn((o) => o.map((v, k) => (k === i ? !v : v)))}
              className={`flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left text-[15px] transition ${on[i] ? "border-brand bg-brand text-white shadow-lift" : "border-line bg-white text-ink hover:border-brand/40"}`}
            >
              <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${on[i] ? "border-gold bg-gold text-brand-deep" : "border-line"}`}>{on[i] && <Check className="h-3.5 w-3.5" />}</span>
              {t}
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-6 text-center">
        {n === 0 ? (
          <p className="text-sm text-muted">Ketuk yang Anda rasakan.</p>
        ) : (
          <div className="inline-flex flex-col items-center gap-3 rounded-2xl bg-gold-soft px-5 py-4 text-heading">
            <p className="text-[15px] font-bold">
              {n >= 3 ? `Anda mencentang ${n}. Ini memang Anda banget, dan Anda tidak sendirian.` : `Anda mencentang ${n}. ${nama} juga pernah begitu.`}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <a href="#bab-kenal" className="btn-ghost">
                Lihat apa yang {nama} lakukan <ArrowDown className="h-4 w-4" />
              </a>
              <Link href="/daftar" className="btn-primary">
                Daftar gratis sekarang
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
