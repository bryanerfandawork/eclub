"use client";

import { useState, useTransition } from "react";
import { setLeaderboard } from "@/app/actions/game";
import { toast } from "@/components/toast";

/** Pilih ikut / keluar dari Papan Juara. */
export function BoardToggle({ on }: { on: boolean }) {
  const [v, setV] = useState(on);
  const [pending, start] = useTransition();
  const flip = () =>
    start(async () => {
      const r = await setLeaderboard(!v).catch(() => ({ ok: false, error: "Koneksi terputus." }));
      if (!r.ok) return toast(r.error ?? "Gagal menyimpan.", "error");
      setV(!v);
      toast(!v ? "Anda ikut Papan Juara 🏆" : "Anda keluar dari Papan Juara.");
    });
  return (
    <div className="card flex items-center gap-4 p-4">
      <span className="text-2xl">🏆</span>
      <span className="min-w-0 flex-1 text-sm">
        <b className="block text-heading">Ikut Papan Juara</b>
        <span className="text-muted">Nama depan & avatar Anda tampil bila masuk 20 besar. Bisa keluar kapan saja.</span>
      </span>
      <button type="button" role="switch" aria-checked={v} onClick={flip} disabled={pending} data-no-busy className={`relative h-7 w-12 shrink-0 rounded-full transition ${v ? "bg-success" : "bg-line"} disabled:opacity-60`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${v ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}
