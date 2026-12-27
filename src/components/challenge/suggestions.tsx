"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { CATS, CAT_KEYS, FAITHS, TEMPLATES, describe, durLabel, type ChallengeCat, type Faith } from "@/lib/challenge";

const LS = "eclub_fokus_iman";

/**
 * Pilihan siap pakai per kategori. Ibadah hanya untuk keyakinan yang dipilih di Ikhtiar Langit.
 * Belum memilih = ditanya dulu di sini (diingat di HP). Umum = kategori ibadah tidak ditampilkan (Ridha, 27 Des 2026).
 */
export function Suggestions({ active, dream, first, faith: chosen }: { /** Agama yang dipilih di Ikhtiar Langit. null = belum memilih. */ faith?: Faith | "umum" | null; active: string[]; /** Kategori yang dibuka lebih dulu. */ first?: ChallengeCat; /** Dibuka dari halaman mimpi: langsung tersambung. */ dream?: string }) {
  const cats = CAT_KEYS.filter((k) => k !== "ibadah" || chosen !== "umum");
  const [cat, setCat] = useState<ChallengeCat>(first && cats.includes(first) ? first : chosen ? cats[0] : cats.find((k) => k !== "ibadah")!);
  const [faith, setFaith] = useState<Faith | null>(chosen && chosen !== "umum" ? chosen : null);
  useEffect(() => {
    if (chosen) return;
    try {
      const f = localStorage.getItem(LS) as Faith | null;
      if (f && f in FAITHS) setFaith(f);
    } catch {}
  }, [chosen]);
  const list = TEMPLATES.filter((t) => t.cat === cat && (cat !== "ibadah" || t.faith === faith));
  const chip = (on: boolean) => `shrink-0 rounded-full px-3 py-2 text-xs font-semibold whitespace-nowrap ${on ? "bg-brand text-white" : "bg-card text-heading ring-1 ring-line hover:bg-paper"}`;
  return (
    <div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kategori">
        {cats.map((k) => (
          <button key={k} type="button" data-no-busy aria-pressed={cat === k} onClick={() => setCat(k)} className={chip(cat === k)}>
            {CATS[k].emoji} {CATS[k].label}
          </button>
        ))}
      </div>
      {cat === "ibadah" && !chosen && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1" role="group" aria-label="Keyakinan">
          {(Object.keys(FAITHS) as Faith[]).map((k) => (
            <button
              key={k}
              type="button"
              data-no-busy
              aria-pressed={faith === k}
              onClick={() => {
                setFaith(k);
                try {
                  localStorage.setItem(LS, k);
                } catch {}
              }}
              className={`py-1 text-xs font-semibold ${faith === k ? "text-brand underline decoration-2 underline-offset-4" : "text-muted"}`}
            >
              {FAITHS[k]}
            </button>
          ))}
        </div>
      )}
      {cat === "ibadah" && !faith && <p className="mt-3 rounded-2xl border border-line bg-card px-4 py-4 text-sm text-muted">Pilih keyakinanmu di atas, supaya pilihannya cocok.</p>}
      <ul hidden={!list.length} className="mt-3 divide-y divide-line rounded-2xl border border-line bg-card px-4">
        {list.map((t) => {
          const on = active.includes(t.key);
          const body = (
            <>
              <span className="text-2xl">{t.emoji}</span>
              <span className="min-w-0 flex-1">
                <b className="block text-heading">{t.title}</b>
                <span className="block text-xs text-muted">{describe(t)}</span>
              </span>
              <span className="shrink-0 text-right text-xs text-muted">{on ? <b className="text-success">Berjalan</b> : `saran ${durLabel(t.rec)}`}</span>
              {!on && <ChevronRight className="h-4 w-4 shrink-0 text-brand" />}
            </>
          );
          return (
            <li key={t.key}>
              {on ? <div className="flex items-center gap-3 py-3 text-sm">{body}</div> : <Link href={`/tantangan/baru?t=${t.key}${dream ? `&m=${dream}` : ""}`} className="flex items-center gap-3 py-3 text-sm">{body}</Link>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
