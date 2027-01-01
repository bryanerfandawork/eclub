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
import { allowedMusic, kindOf, PRESETS, startPomodoro, youtubeEmbed, type Mode, type Music, type Preset } from "@/lib/pomodoro";
import { MusicPicker } from "./picker";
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
  const [mode, setMode] = useState<Mode>("penuh");
  const [youtube, setYoutube] = useState("");
  const [what, setWhat] = useState(label);
  const [busy, start] = useTransition();

  useEffect(() => {
    const p = Number(localStorage.getItem("eclub_pomodoro_preset"));
    if (p === 50 && plus) setPreset(50);
    setMusic(allowedMusic(localStorage.getItem("eclub_pomodoro_music") ?? (plus ? "lofi:all" : "rain"), plus));
    setMode(plus && localStorage.getItem("eclub_pomodoro_mode") === "semi" ? "semi" : "penuh");
    setYoutube(localStorage.getItem("eclub_pomodoro_youtube") ?? "");
  }, [plus]);

  const go = async () => {
    if (kindOf(music) === "youtube" && !youtubeEmbed(youtube)) return toast("Tempel link YouTube dulu, atau pilih musik lain.", "error");
    // Layar penuh sungguhan (bilah HP ikut hilang) juga harus dari ketukan ini. iPhone tidak mendukung.
    if (mode === "penuh") void document.documentElement.requestFullscreen?.().catch(() => {});
    // Suara harus dinyalakan langsung dari ketukan ini, sebelum menunggu server.
    unlockAudio(Number(localStorage.getItem("eclub_pomodoro_volume") ?? 0.6));
    if (later && !(await askConfirm(`Ini pekerjaan untuk ${later}. Kerjakan hari ini?`, "Ya, kerjakan hari ini", "info"))) return;
    localStorage.setItem("eclub_pomodoro_preset", String(preset));
    localStorage.setItem("eclub_pomodoro_music", music);
    localStorage.setItem("eclub_pomodoro_mode", mode);
    localStorage.setItem("eclub_pomodoro_youtube", youtube);
    start(async () => {
      if (taskId && !(await stillWorking(taskId, false))) {
        if (workspaceId && !(await passGeo("ws", workspaceId))) return;
        const f = new FormData();
        f.set("id", taskId);
        f.set("op", "start");
        await taskTimer(f);
        if (!(await stillWorking(taskId, false))) return toast("Timer tugas ini belum bisa dinyalakan.", "error");
      }
      startPomodoro({ taskId, planId, shift, label: what.trim() || "Fokus", preset, music, mode, youtube });
      onStart?.();
    });
  };

  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-heading"}`;
  const body = (
    <div className="space-y-3">
      {!taskId && !planId && (
        <label className="block text-xs font-semibold text-muted">
          Mengerjakan apa? <span className="font-normal">(boleh dikosongkan)</span>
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
      <MusicPicker music={music} plus={plus} youtube={youtube} onMusic={setMusic} onYoutube={setYoutube} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Mode fokus">
        <button type="button" data-no-busy aria-pressed={mode === "penuh"} onClick={() => setMode("penuh")} className={chip(mode === "penuh")}>Fokus penuh: hanya timer</button>
        {plus ? (
          <button type="button" data-no-busy aria-pressed={mode === "semi"} onClick={() => setMode("semi")} className={chip(mode === "semi")}>Semi: menu kerja bisa dibuka</button>
        ) : (
          <Link href="/fitur-plus" className={`${chip(false)} opacity-70`}>🔒 Semi fokus Plus</Link>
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
      <p className="mt-2">Saat berjalan, layar berubah jadi timer besar. Selesai ditanya dulu. HP tidak benar-benar terkunci: telepon dan aplikasi lain tetap bisa dibuka.</p>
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
