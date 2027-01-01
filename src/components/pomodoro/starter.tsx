"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Loader2, Play } from "lucide-react";
import { stillWorking } from "@/app/actions/pomodoro";
import { taskTimer } from "@/app/actions/team";
import { askConfirm } from "@/components/confirm";
import { Info } from "@/components/info";
import { toast } from "@/components/toast";
import { passGeo } from "@/lib/geo-client";
import { MUSICS, PRESETS, startPomodoro, type Music, type Preset } from "@/lib/pomodoro";
import { unlockAudio } from "@/lib/pomodoro-audio";

/** Pilih irama dan musik, lalu mulai. Untuk tugas: timer kerjanya ikut dinyalakan. */
export function PomodoroStarter({ taskId = null, workspaceId = "", planId = null, onStart, shift = false, label = "", plus, later = "", bare = false }: {
  taskId?: string | null;
  /** Aktivitas pemilik tugas itu, untuk cek lokasi kerja. */
  workspaceId?: string;
  /** Rencana pribadi (daily_actions). */
  planId?: string | null;
  onStart?: () => void;
  shift?: boolean;
  label?: string;
  /** Boleh 50/10 dan semua musik. */
  plus: boolean;
  /** Jadwal tugas bila belum hari ini (dikonfirmasi dulu). */
  later?: string;
  /** Tanpa lipatan. */
  bare?: boolean;
}) {
  const [preset, setPreset] = useState<Preset>(25);
  const [music, setMusic] = useState<Music>("rain");
  const [what, setWhat] = useState(label);
  const [busy, start] = useTransition();

  useEffect(() => {
    const p = Number(localStorage.getItem("eclub_pomodoro_preset"));
    const m = localStorage.getItem("eclub_pomodoro_music") as Music | null;
    if (p === 50 && plus) setPreset(50);
    const found = MUSICS.find((x) => x.key === m);
    if (found && (plus || !found.plus)) setMusic(found.key);
    else if (plus) setMusic("lofi");
  }, [plus]);

  const go = async () => {
    // Suara harus dinyalakan langsung dari ketukan ini, sebelum menunggu server.
    unlockAudio(Number(localStorage.getItem("eclub_pomodoro_volume") ?? 0.6));
    if (later && !(await askConfirm(`Ini pekerjaan untuk ${later}. Kerjakan hari ini?`, "Ya, kerjakan hari ini", "info"))) return;
    localStorage.setItem("eclub_pomodoro_preset", String(preset));
    localStorage.setItem("eclub_pomodoro_music", music);
    start(async () => {
      if (taskId && !(await stillWorking(taskId, false))) {
        if (workspaceId && !(await passGeo("ws", workspaceId))) return;
        const f = new FormData();
        f.set("id", taskId);
        f.set("op", "start");
        await taskTimer(f);
        if (!(await stillWorking(taskId, false))) return toast("Timer tugas ini belum bisa dinyalakan.", "error");
      }
      startPomodoro({ taskId, planId, shift, label: what.trim() || "Fokus", preset, music });
      onStart?.();
    });
  };

  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-heading"}`;
  const body = (
    <div className="space-y-3">
      {!taskId && !planId && (
        <label className="block text-xs font-semibold text-muted">
          Mengerjakan apa?
          <input className="input mt-1" maxLength={120} value={what} onChange={(e) => setWhat(e.target.value)} placeholder="mis. packing pesanan" />
        </label>
      )}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Irama">
        {PRESETS.map((p) =>
          p.plus && !plus ? (
            <Link key={p.key} href="/fitur-plus" className={chip(false)}>🔒 {p.key}/{p.rest} Plus</Link>
          ) : (
            <button key={p.key} type="button" data-no-busy aria-pressed={preset === p.key} onClick={() => setPreset(p.key)} className={chip(preset === p.key)}>{p.key} menit, istirahat {p.rest}</button>
          ),
        )}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Musik">
        {MUSICS.map((m) =>
          m.plus && !plus ? (
            <Link key={m.key} href="/fitur-plus" className={`${chip(false)} opacity-70`}>🔒 {m.label}</Link>
          ) : (
            <button key={m.key} type="button" data-no-busy aria-pressed={music === m.key} onClick={() => setMusic(m.key)} className={chip(music === m.key)}>{m.emoji} {m.label}</button>
          ),
        )}
      </div>
      <button type="button" data-no-busy disabled={busy} onClick={() => void go()} className="btn-start w-full py-3">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Mulai pomodoro
      </button>
    </div>
  );
  const help = (
    <Info title="Pomodoro">
      <p>Fokus penuh pada satu hal, lalu istirahat sebentar: 25 menit kerja 5 menit istirahat, atau 50 kerja 10 istirahat.</p>
      <p className="mt-2">Bunyi naik artinya mulai kerja. Bunyi turun artinya istirahat, dan musik berhenti. Siklus berikutnya baru jalan setelah Anda menekan Mulai.</p>
      <p className="mt-2">Setiap siklus tercatat: ke berapa, mengerjakan apa, jam berapa. Saat shift, ikut masuk rincian shift. Pada tugas, timer kerja ikut menyala, dan istirahat pendek tetap dihitung jam kerja.</p>
      <p className="mt-2">Biarkan aplikasi terbuka supaya bunyinya terdengar, dan pastikan HP tidak dalam mode senyap.</p>
    </Info>
  );
  if (bare) return <div><p className="mb-3 font-bold text-heading">🍅 Pomodoro{help}</p>{body}</div>;
  return (
    <details className="w-full rounded-2xl border border-line p-3 text-left">
      <summary className="cursor-pointer text-sm font-bold text-heading">🍅 Pakai pomodoro (fokus + musik){help}</summary>
      <div className="mt-3">{body}</div>
    </details>
  );
}
