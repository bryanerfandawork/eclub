"use client";

import { useState, useTransition } from "react";
import { Gift } from "lucide-react";
import { claimGame } from "@/app/actions/game";
import { toast } from "@/components/toast";
import { POINT_CHEST, POINT_MISSION, type MissionState } from "@/lib/game";

/**
 * Selama ada Tantangan, daftar Misi harian disembunyikan supaya hanya ada satu ajakan (Ridha, 22 Des 2026).
 * Poin dan peti dari laporan yang sudah diisi tidak hilang: cukup satu baris ini, satu ketukan mengambil semuanya.
 */
export function RewardRow({ missions, chestClaimed }: { missions: MissionState[]; chestClaimed: boolean }) {
  const all = missions.length > 0 && missions.every((m) => m.done);
  const [kinds, setKinds] = useState(() => [...missions.filter((m) => m.done && !m.claimed).map((m) => `misi_${m.key}`), ...(all && !chestClaimed ? ["peti"] : [])]);
  const [pending, start] = useTransition();
  if (!kinds.length) return null;
  const total = kinds.reduce((n, k) => n + (k === "peti" ? POINT_CHEST : POINT_MISSION), 0);
  const take = () =>
    start(async () => {
      let got = 0;
      const left = [...kinds];
      let error = "";
      for (const k of kinds) {
        const r = await claimGame(k).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi.", points: 0 }));
        if (!r.ok) {
          error = r.error ?? "Hadiah belum terambil. Coba lagi.";
          break;
        }
        got += r.points ?? 0;
        left.shift();
      }
      setKinds(left);
      if (got) toast(`+${got} poin! 🎉`);
      if (error) toast(error, "error");
    });
  return (
    <button type="button" data-no-busy disabled={pending} onClick={take} className="flex w-full items-center gap-3 rounded-2xl border border-gold/50 bg-gold-soft/60 px-4 py-3 text-left text-sm disabled:opacity-60">
      <Gift className="h-5 w-5 shrink-0 text-brand" />
      <span className="min-w-0 flex-1 font-semibold text-heading">{all ? "Peti hadiah hari ini siap" : "Hadiah laporan hari ini siap"}</span>
      <span className="shrink-0 rounded-full bg-gold px-3 py-1 text-xs font-bold text-white">{pending ? "..." : `Ambil +${total} poin`}</span>
    </button>
  );
}
