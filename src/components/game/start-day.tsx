"use client";

import { useEffect, useState, useTransition } from "react";
import { Flame, Shield, X } from "lucide-react";
import { claimGame } from "@/app/actions/game";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { DAY_THEMES, MISSIONS, weekdayMon, type MissionState } from "@/lib/game";
import type { AvatarConfig } from "@/lib/avatar";
import { GoldInvite, type Invite } from "./gold-invite";

const LS = "eclub_start_day";

/**
 * Layar Mulai Hari (Plus, game tahap 2): muncul sekali saat pertama membuka EClub setiap hari.
 * Tema tetap per hari + misi hari ini + api semangat + hadiah kejutan 5–30 poin. Bisa dilewati,
 * dan dimatikan di Profil. Tidak muncul lagi di hari yang sama (localStorage).
 */
export function StartDay({
  a,
  first,
  day,
  streak,
  shields,
  missions,
  gift,
  giftClaimed,
  hat = false,
  invite = null,
}: {
  a: AvatarConfig;
  first: string;
  day: string;
  streak: number;
  shields: number;
  missions: MissionState[];
  gift: number;
  giftClaimed: boolean;
  hat?: boolean;
  /** Jumat: kartu emas ajak teman. */
  invite?: Invite | null;
}) {
  const [open, setOpen] = useState(false);
  const [got, setGot] = useState<number | null>(giftClaimed ? 0 : null);
  const [pending, start] = useTransition();
  useEffect(() => {
    try {
      if (localStorage.getItem(LS) === day) return;
      // Jangan tumpuk dengan tur sambutan atau momen avatar lahir.
      if (localStorage.getItem("eclub_avatar_born") !== "1") return;
      setOpen(true);
    } catch {}
  }, [day]);
  const close = () => {
    try {
      localStorage.setItem(LS, day);
    } catch {}
    setOpen(false);
  };
  if (!open) return null;
  const theme = DAY_THEMES[weekdayMon(day)];
  const h = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" })) % 24;
  const greet = h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";
  const openGift = () =>
    start(async () => {
      const r = await claimGame("pagi").catch(() => null);
      setGot(r?.ok ? (r.points ?? 0) || gift : 0);
    });
  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Mulai hari">
      <div className="relative w-full max-w-md overflow-hidden rounded-t-[32px] bg-gradient-to-b from-brand-deep via-brand to-brand-deep px-6 pt-6 pb-8 text-white shadow-lift sm:rounded-[32px]">
        <button onClick={close} className="absolute top-4 right-4 inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold hover:bg-white/20" data-no-busy>
          Lewati <X className="h-3.5 w-3.5" />
        </button>
        <p className="text-[11px] font-bold tracking-widest text-gold uppercase">
          {theme.emoji} {theme.title}
        </p>
        <h2 className="mt-1 text-2xl font-extrabold">{greet}, {first}!</h2>
        <p className="mt-1 text-sm text-white/80">{theme.line}</p>

        <div className="mt-3 flex items-end justify-center gap-4">
          <div className="av-hop">
            <TemanTumbuh a={a} mood="girang" size={130} hat={hat} />
          </div>
          <div className="mb-4 space-y-1.5 text-left text-xs font-semibold">
            <p className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
              <Flame className="h-4 w-4 text-[#F59E5B]" /> Api {streak} hari
            </p>
            <p className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
              <Shield className="h-4 w-4 text-gold" /> {shields} perisai
            </p>
          </div>
        </div>

        <div className="mt-3 rounded-2xl bg-white/10 p-3">
          <p className="text-xs font-bold text-gold">Misi hari ini</p>
          <ul className="mt-1 space-y-1 text-sm">
            {missions.map((m) => (
              <li key={m.key} className="flex items-center gap-2">
                <span>{m.done ? "✅" : MISSIONS[m.key].emoji}</span>
                <span className={m.done ? "text-white/60 line-through" : ""}>{MISSIONS[m.key].label}</span>
              </li>
            ))}
          </ul>
        </div>

        {invite && weekdayMon(day) === 4 && (
          <div className="mt-3">
            <GoldInvite inv={invite} compact />
          </div>
        )}

        {got === null ? (
          <button onClick={openGift} disabled={pending} className="mt-4 w-full rounded-2xl bg-gold py-3.5 text-base font-extrabold text-brand-deep shadow-soft disabled:opacity-70" data-no-busy>
            {pending ? "Membuka..." : "🎁 Buka hadiah kejutan"}
          </button>
        ) : (
          <div className="mt-4 text-center">
            {got > 0 && <p className="av-hop text-2xl font-extrabold text-gold">+{got} poin!</p>}
            <button onClick={close} className="mt-2 w-full rounded-2xl bg-white py-3.5 text-base font-extrabold text-brand shadow-soft" data-no-busy>
              Mulai hari →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
