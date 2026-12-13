"use client";

import { useState, useTransition } from "react";
import { setStartScreen } from "@/app/actions/game";
import { toast } from "@/components/toast";

/** Profil: nyala/matikan Layar Mulai Hari (Plus). */
export function StartToggle({ on }: { on: boolean }) {
  const [v, setV] = useState(on);
  const [pending, start] = useTransition();
  const flip = () =>
    start(async () => {
      const r = await setStartScreen(!v).catch(() => ({ ok: false, error: "Koneksi terputus." }));
      if (!r.ok) return toast(r.error ?? "Gagal menyimpan.", "error");
      setV(!v);
      toast(!v ? "Layar Mulai Hari dinyalakan." : "Layar Mulai Hari dimatikan.");
    });
  return (
    <div className="card mt-5 flex items-center gap-4 p-5">
      <span className="text-2xl">🌅</span>
      <span className="min-w-0 flex-1">
        <b className="block text-heading">Layar Mulai Hari</b>
        <span className="block text-sm text-muted">Sapaan pagi dari Teman Tumbuh: misi hari ini dan hadiah kejutan, sekali sehari.</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={v}
        onClick={flip}
        disabled={pending}
        data-no-busy
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${v ? "bg-success" : "bg-line"} disabled:opacity-60`}
      >
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${v ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}
