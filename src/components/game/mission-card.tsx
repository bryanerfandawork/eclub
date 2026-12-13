"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Gift, Shield } from "lucide-react";
import { claimGame } from "@/app/actions/game";
import { toast } from "@/components/toast";
import { MISSIONS, POINT_CHEST, POINT_MISSION, type MissionState } from "@/lib/game";

/**
 * Misi harian di Hari ini (game tahap 2): 3 misi berpola tetap per hari, hadiah diambil dengan tombol,
 * ketiganya beres = peti hadiah. Poin dipakai di Toko Avatar nanti.
 */
export function MissionCard({
  missions,
  chestClaimed,
  points,
  level,
  title,
  pct,
  shields,
}: {
  missions: MissionState[];
  chestClaimed: boolean;
  points: number;
  level: number;
  title: string;
  pct: number;
  shields: number;
}) {
  const [claimed, setClaimed] = useState(() => new Set([...missions.filter((m) => m.claimed).map((m) => `misi_${m.key}`), ...(chestClaimed ? ["peti"] : [])]));
  const [pts, setPts] = useState(points);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const allDone = missions.every((m) => m.done);
  const doneCount = missions.filter((m) => m.done).length;

  const claim = (kind: string) => {
    setBusy(kind);
    start(async () => {
      const r = await claimGame(kind).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi.", points: 0 }));
      setBusy(null);
      if (!r.ok) return toast(r.error ?? "Gagal mengambil hadiah.", "error");
      setClaimed((s) => new Set(s).add(kind));
      if (r.points) {
        setPts((p) => p + (r.points ?? 0));
        toast(`+${r.points} poin! 🎉`);
      }
    });
  };

  return (
    <section id="misi" className="card scroll-mt-24 p-4" aria-label="Misi hari ini">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-heading">🎯 Misi hari ini <span className="font-normal text-muted">({doneCount}/3)</span></h2>
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-heading">
          {shields > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-paper px-2 py-0.5" title="Perisai api: menjaga api semangat saat bolos melebihi jatah libur">
              <Shield className="h-3 w-3 text-brand" /> {shields}
            </span>
          )}
          <Link href="/avatar/toko" title="Belanjakan poin di Toko Avatar" className="rounded-full bg-gold-soft px-2 py-0.5 hover:brightness-95">
            Lv {level} · {pts.toLocaleString("id-ID")} poin 🛍️
          </Link>
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper" title={`${title}: ${pct}% menuju level berikutnya`}>
        <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <ul className="mt-2 divide-y divide-line">
        {missions.map((m) => {
          const info = MISSIONS[m.key];
          const kind = `misi_${m.key}`;
          const got = claimed.has(kind);
          return (
            <li key={m.key} className="flex items-center gap-3 py-2 text-sm">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-base ${m.done ? "bg-success/10" : "bg-paper grayscale"}`}>{info.emoji}</span>
              <span className={`min-w-0 flex-1 ${got ? "text-muted line-through" : "text-heading"}`}>{info.label}</span>
              {got ? (
                <span className="text-xs font-semibold text-success">✓ +{POINT_MISSION}</span>
              ) : m.done ? (
                <button onClick={() => claim(kind)} disabled={pending} data-no-busy className="av-bob rounded-full bg-gold px-3 py-1 text-xs font-bold text-white shadow-soft disabled:opacity-60">
                  {busy === kind ? "..." : `Ambil +${POINT_MISSION}`}
                </button>
              ) : (
                <Link href={info.href} className="text-xs font-semibold text-brand">
                  Kerjakan ›
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <div className={`mt-2 flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${allDone && !claimed.has("peti") ? "bg-gold-soft" : "bg-paper"}`}>
        <Gift className={`h-5 w-5 shrink-0 ${allDone ? "text-brand" : "text-muted"}`} />
        <span className="min-w-0 flex-1 text-xs text-heading">
          {claimed.has("peti") ? "Peti hari ini sudah dibuka. Sampai besok!" : allDone ? "Semua misi beres. Peti hadiah siap dibuka!" : "Selesaikan ketiga misi untuk membuka peti hadiah."}
        </span>
        {allDone && !claimed.has("peti") && (
          <button onClick={() => claim("peti")} disabled={pending} data-no-busy className="av-hop rounded-full bg-brand px-3 py-1 text-xs font-bold text-white disabled:opacity-60">
            {busy === "peti" ? "..." : `Buka +${POINT_CHEST}`}
          </button>
        )}
      </div>
    </section>
  );
}
