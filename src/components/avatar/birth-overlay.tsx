"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markBorn } from "@/app/actions/avatar";
import { TemanTumbuh } from "./teman-tumbuh";
import type { AvatarConfig } from "@/lib/avatar";
import { BackLayer } from "@/lib/back-layer";

const LS = "eclub_avatar_born";
const COLORS = ["#D4A53A", "#8B2220", "#F3EDE4", "#E07A3F", "#2F4A3A"];

/**
 * Momen "Teman Tumbuh lahir" (sekali saja, setelah setup awal selesai):
 * layar gelap → terang, avatar bangun, menyapa, lalu tombol Mulai Perjalanan ke peta.
 */
export function BirthOverlay({ a, first, askStart = false }: { a: AvatarConfig; first: string; askStart?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(a.name);
  const [pending, start] = useTransition();
  useEffect(() => {
    try {
      if (localStorage.getItem(LS) !== "1") setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);
  if (!open) return null;
  const go = () =>
    start(async () => {
      try {
        localStorage.setItem(LS, "1");
      } catch {}
      await markBorn(name).catch(() => null);
      setOpen(false);
      // Setelah lahir: tanya sekali "Mau mulai dari mana?" (belum pernah memilih).
      if (askStart) router.push("/pilih-awal");
      else document.getElementById("peta")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  const shown = { ...a, name: name.trim() || a.name };
  return (
    <div className="av-dawn fixed inset-0 z-[80] flex flex-col items-center justify-center overflow-hidden px-6 text-center" role="dialog" aria-modal="true" aria-label="Teman Tumbuh lahir">
      <BackLayer onBack={() => !pending && setOpen(false)} />
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className="av-confetti absolute top-0 h-2.5 w-1.5 rounded-sm"
          style={{ left: `${(i * 37) % 100}%`, background: COLORS[i % COLORS.length], animationDelay: `${2.4 + (i % 6) * 0.15}s` }}
        />
      ))}
      <div className="relative">
        <span aria-hidden className="av-glow absolute inset-0 -m-8 rounded-full bg-[radial-gradient(circle,rgba(212,165,58,.45),transparent_65%)]" />
        <div className="av-wake relative">
          <TemanTumbuh a={shown} mood="girang" size={190} />
        </div>
      </div>
      <div className="av-later mt-4 max-w-sm">
        <p className="text-xs font-bold tracking-widest text-gold uppercase">🎉 Setup selesai</p>
        <h2 className="mt-1 text-2xl font-extrabold text-heading">{first ? `Halo ${first}` : "Halo"}! Aku {shown.name}.</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink">
          Aku Teman Tumbuh-mu. Setiap kamu menyelesaikan kegiatan harianmu, aku ikut kenyang dan bahagia. Ayo kita jalan bersama menuju mimpimu!
        </p>
        <label className="mt-4 block text-left text-xs font-semibold text-muted">
          Mau kasih aku nama lain? (boleh dilewati)
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 16))} className="input mt-1 text-center" maxLength={16} />
        </label>
        <button onClick={go} disabled={pending} className="btn-primary mt-4 w-full py-3.5 text-base" data-no-busy>
          {pending ? "Menyiapkan peta..." : "Mulai Perjalanan →"}
        </button>
      </div>
    </div>
  );
}
