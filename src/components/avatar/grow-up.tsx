"use client";

import { useEffect, useState } from "react";
import { TemanTumbuh } from "./teman-tumbuh";
import type { AvatarConfig } from "@/lib/avatar";
import { BackLayer } from "@/lib/back-layer";

const LS = "eclub_stage";

/** Perayaan naik tahap tumbuh (sekali per tahap, dicatat di perangkat). Pertama kali hanya dicatat diam-diam. */
export function GrowUp({ a, stage, name, emoji }: { a: AvatarConfig; stage: number; name: string; emoji: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      const prev = localStorage.getItem(LS);
      if (prev !== null && Number(prev) < stage) setOpen(true);
      localStorage.setItem(LS, String(stage));
    } catch {}
  }, [stage]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[76] flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Teman Tumbuh tumbuh">
      <BackLayer onBack={() => setOpen(false)} />
      <div className="w-full max-w-sm rounded-[32px] bg-gradient-to-b from-brand-deep via-brand to-brand-deep p-6 text-center text-white shadow-lift">
        <p className="text-xs font-bold tracking-widest text-gold uppercase">Selamat!</p>
        <div className="av-hop mt-2 flex justify-center">
          <TemanTumbuh a={a} mood="girang" size={150} stage={stage} />
        </div>
        <p className="mt-2 text-2xl font-extrabold">
          {a.name} tumbuh jadi {emoji} {name}
        </p>
        <p className="mt-1 text-sm text-white/80">Ini hasil kebiasaan baikmu setiap hari. Terus melangkah menuju mimpimu!</p>
        <button onClick={() => setOpen(false)} className="mt-4 w-full rounded-2xl bg-gold py-3 font-extrabold text-brand-deep" data-no-busy>
          Lanjut tumbuh →
        </button>
      </div>
    </div>
  );
}
