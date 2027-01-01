"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ChevronRight, Search } from "lucide-react";
import { PAGES, POPULER, SURAT, cariSurat, juzStart, pageStart } from "@/lib/quran";
import { Lembar } from "./lembar";

export type Tab = "surat" | "juz" | "halaman";
const TABS: { key: Tab; label: string }[] = [
  { key: "surat", label: "Surat" },
  { key: "juz", label: "Juz" },
  { key: "halaman", label: "Halaman" },
];

/** Pilih surat, lalu ayatnya. Atau langsung lompat ke juz dan halaman. */
export function Pilih({ first = "surat", now, title = "Mau baca yang mana?", mulai = "Baca dari awal surat", onPick, onClose }: { first?: Tab; title?: string; /** Tulisan tombol ayat pertama. */ mulai?: string; now: { s: number; a: number; p: number; j: number }; onPick: (s: number, a: number) => void; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>(first);
  const [q, setQ] = useState("");
  const [surat, setSurat] = useState<number | null>(null);
  const [hal, setHal] = useState(now.p);
  const list = useMemo(() => cariSurat(q), [q]);
  const S = surat ? SURAT[surat - 1] : null;
  return (
    <Lembar title={S ? S.n : title} onClose={onClose} tall>
      {(close) => {
        const pick = (s: number, a: number) => {
          onPick(s, a);
          close();
        };
        if (S && surat)
          return (
            <>
              <button type="button" data-no-busy onClick={() => setSurat(null)} className="-ml-1 flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-brand">
                <ArrowLeft className="h-4 w-4" /> Pilih surat lain
              </button>
              <button type="button" data-no-busy onClick={() => pick(surat, 1)} className="btn-primary mt-1 !py-3.5">
                {mulai}
              </button>
              <p className="mt-4 text-sm font-semibold text-heading">Atau pilih ayatnya</p>
              <div className="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-8">
                {Array.from({ length: S.c }, (_, i) => i + 1).map((a) => (
                  <button key={a} type="button" data-no-busy onClick={() => pick(surat, a)} className={`h-12 rounded-xl text-base font-semibold ${surat === now.s && a === now.a ? "bg-gold text-heading" : "bg-paper text-heading ring-1 ring-line"}`}>
                    {a}
                  </button>
                ))}
              </div>
            </>
          );
        return (
          <>
            <div className="sticky top-0 z-10 bg-white pb-3">
              <div className="grid grid-cols-3 gap-1 rounded-2xl bg-paper p-1" role="tablist" aria-label="Cara memilih">
                {TABS.map((t) => (
                  <button key={t.key} type="button" role="tab" data-no-busy aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`min-h-11 rounded-xl text-sm font-semibold ${tab === t.key ? "bg-brand text-white" : "text-heading"}`}>
                    {t.label}
                  </button>
                ))}
              </div>
              {tab === "surat" && (
                <label className="relative mt-3 block">
                  <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Cari nama surat, misalnya yasin" aria-label="Cari surat" className="input !pl-11" />
                </label>
              )}
            </div>
            {tab === "surat" && (
              <>
                {!q && (
                  <div className="flex flex-wrap gap-2 pb-2">
                    {POPULER.map((s) => (
                      <button key={s} type="button" data-no-busy onClick={() => pick(s, 1)} className="min-h-10 rounded-full bg-gold-soft px-4 text-sm font-semibold text-heading">
                        {SURAT[s - 1].n}
                      </button>
                    ))}
                  </div>
                )}
                <ul className="divide-y divide-line">
                  {list.map((s) => (
                    <li key={s}>
                      <button type="button" data-no-busy onClick={() => setSurat(s)} className="flex w-full items-center gap-3 py-3 text-left">
                        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold ${s === now.s ? "bg-gold text-heading" : "bg-paper text-brand"}`}>{s}</span>
                        <span className="min-w-0 flex-1">
                          <b className="block text-heading">{SURAT[s - 1].n}</b>
                          <span className="block truncate text-xs text-muted">
                            {SURAT[s - 1].arti} · {SURAT[s - 1].c} ayat · {SURAT[s - 1].k}
                          </span>
                        </span>
                        <span lang="ar" dir="rtl" className="q-arab shrink-0 text-xl text-heading">
                          {SURAT[s - 1].ar}
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                      </button>
                    </li>
                  ))}
                  {!list.length && <li className="py-6 text-sm text-muted">Belum ketemu. Coba ejaan lain, atau tulis nomor suratnya.</li>}
                </ul>
              </>
            )}
            {tab === "juz" && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => {
                  const [s, a] = juzStart(j);
                  return (
                    <button key={j} type="button" data-no-busy onClick={() => pick(s, a)} className={`rounded-2xl px-4 py-3 text-left ${j === now.j ? "bg-gold-soft ring-1 ring-gold" : "bg-paper ring-1 ring-line"}`}>
                      <b className="block text-base text-heading">Juz {j}</b>
                      <span className="block truncate text-xs text-muted">
                        {SURAT[s - 1].n} {a}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {tab === "halaman" && (
              <div className="py-2">
                <div className="flex items-center justify-center gap-4">
                  <button type="button" data-no-busy aria-label="Kurangi satu halaman" onClick={() => setHal(Math.max(1, hal - 1))} className="h-14 w-14 rounded-full bg-paper text-2xl font-bold text-brand ring-1 ring-line">
                    −
                  </button>
                  <input type="number" inputMode="numeric" min={1} max={PAGES} value={hal || ""} aria-label="Nomor halaman" onFocus={(e) => e.target.select()} onChange={(e) => setHal(Math.min(PAGES, Math.max(0, Math.round(Number(e.target.value)) || 0)))} className="input !w-32 !py-3 text-center !text-3xl font-bold" />
                  <button type="button" data-no-busy aria-label="Tambah satu halaman" onClick={() => setHal(Math.min(PAGES, hal + 1))} className="h-14 w-14 rounded-full bg-paper text-2xl font-bold text-brand ring-1 ring-line">
                    +
                  </button>
                </div>
                <input type="range" min={1} max={PAGES} value={hal || 1} aria-label="Geser halaman" onChange={(e) => setHal(Number(e.target.value))} className="mt-6 w-full accent-brand" />
                <p className="mt-3 text-center text-sm text-muted">
                  Dari {PAGES} halaman. {hal > 0 && `Halaman ini mulai ${SURAT[pageStart(hal)[0] - 1].n} ayat ${pageStart(hal)[1]}.`}
                </p>
                <button type="button" data-no-busy disabled={!hal} onClick={() => pick(...pageStart(hal))} className="btn-primary mt-5 w-full !py-3.5">
                  Buka halaman {hal || ""}
                </button>
              </div>
            )}
          </>
        );
      }}
    </Lembar>
  );
}
