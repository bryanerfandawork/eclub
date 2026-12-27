"use client";

import { Info } from "@/components/info";
import { useState, useTransition } from "react";
import { setAffiliateBoard } from "@/app/actions/affiliate";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { toast } from "@/components/toast";
import type { AffBoard } from "@/lib/affiliate";
import { SEBUTAN_AFFILIATE } from "@/lib/sebutan";

const MEDAL = ["🥇", "🥈", "🥉"];

/** Papan affiliate: teman yang diajak langsung dan sudah membayar (SQL 130). Akun Gratis hanya melihat. */
export function AffiliateBoard({ month, all, shown, canJoin }: { month: AffBoard; all: AffBoard; shown: boolean; canJoin: boolean }) {
  const [tab, setTab] = useState<"month" | "all">("month");
  const [on, setOn] = useState(shown);
  const [pending, start] = useTransition();
  const b = tab === "month" ? month : all;
  const flip = () =>
    start(async () => {
      const r = await setAffiliateBoard(!on).catch(() => ({ ok: false, error: "Koneksi terputus." }));
      if (!r.ok) return toast(r.error ?? "Gagal menyimpan.", "error");
      setOn(!on);
      toast(!on ? "Nama Anda tampil di papan 🏆" : "Nama Anda disamarkan.");
    });
  return (
    <section id="papan" className="card scroll-mt-24 p-5">
      <h3 className="font-bold text-heading">🏆 Papan {SEBUTAN_AFFILIATE}<Info>Siapa yang paling banyak mengajak bertumbuh. Dihitung dari teman yang diajak langsung dan sudah membeli.</Info></h3>
      <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-paper p-1 text-sm font-semibold">
        {(["month", "all"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`rounded-lg py-2 transition ${tab === k ? "bg-white text-brand shadow-soft" : "text-muted"}`}>
            {k === "month" ? "Bulan ini" : "Sepanjang waktu"}
          </button>
        ))}
      </div>
      {canJoin && (
        <p className="mt-3 rounded-xl bg-gold-soft px-4 py-3 text-sm text-heading">
          {b.me ? (
            <>
              Anda di peringkat <b>{b.me.rank}</b> dari {b.total} dengan <b>{b.me.buyers} teman</b>.{" "}
              {b.me.need > 0 ? `${b.me.need} teman lagi untuk naik satu peringkat.` : "Anda yang teratas!"}
            </>
          ) : (
            <>Belum ada teman yang membeli {tab === "month" ? "bulan ini" : "lewat Anda"}. Satu teman sudah cukup untuk masuk papan.</>
          )}
        </p>
      )}
      {b.rows.length > 0 ? (
        <ol className="mt-3 divide-y divide-line">
          {b.rows.map((r) => (
            <li key={r.rank} className={`flex items-center gap-3 py-2.5 ${r.me ? "-mx-2 rounded-xl bg-gold-soft/40 px-2" : ""}`}>
              <span className="w-7 shrink-0 text-center text-sm font-bold text-heading">{MEDAL[r.rank - 1] ?? r.rank}</span>
              <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-paper text-sm font-bold text-brand">
                {r.avatar ? <TemanTumbuh a={r.avatar} size={36} still /> : r.name.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-heading">
                {r.name}
                {r.me ? " (Anda)" : ""}
              </span>
              <span className="shrink-0 text-sm font-bold text-brand">{r.buyers} teman</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="py-6 text-center text-sm text-muted">{tab === "month" ? "Papan bulan ini masih kosong. Posisi pertama menunggu." : "Papan masih kosong. Posisi pertama menunggu."}</p>
      )}
      {canJoin && (
        <div className="mt-3 flex items-center gap-4 border-t border-line pt-4">
          <span className="min-w-0 flex-1 text-sm">
            <b className="block text-heading">Tampilkan nama saya</b>
            <span className="text-muted">Kalau mati, orang lain hanya melihat huruf depan Anda. Jumlah komisi tidak pernah ditampilkan.</span>
          </span>
          <button type="button" role="switch" aria-checked={on} aria-label="Tampilkan nama saya di papan" onClick={flip} disabled={pending} data-no-busy className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-success" : "bg-line"} disabled:opacity-60`}>
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
          </button>
        </div>
      )}
    </section>
  );
}
