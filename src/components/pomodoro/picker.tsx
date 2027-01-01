"use client";

import Link from "next/link";
import { kindOf, MUSICS, TRACKS, trackOf, youtubeEmbed, type Music } from "@/lib/pomodoro";

const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white text-heading"}`;

/** Pilih jenis musik, lagunya, atau link YouTube. Dipakai sebelum mulai dan saat timer berjalan. */
export function MusicPicker({ music, plus, youtube, onMusic, onYoutube }: { music: Music; plus: boolean; youtube: string; onMusic: (m: Music) => void; onYoutube: (link: string) => void }) {
  const kind = kindOf(music);
  const tracks = TRACKS[kind];
  return (
    <div className="space-y-2 text-left">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Musik">
        {MUSICS.map((m) =>
          m.plus && !plus ? (
            <Link key={m.key} href="/fitur-plus" className={`${chip(false)} opacity-70`}>🔒 {m.label}</Link>
          ) : (
            <button key={m.key} type="button" data-no-busy aria-pressed={kind === m.key} onClick={() => onMusic(TRACKS[m.key] ? `${m.key}:${plus ? "all" : 0}` : m.key)} className={chip(kind === m.key)}>{m.emoji} {m.label}</button>
          ),
        )}
      </div>
      {tracks && (
        <label className="block text-xs font-semibold text-muted">
          {plus ? `Playlist (${tracks.length} lagu)` : "Lagu"}
          <select className="input mt-1" value={String(trackOf(music))} onChange={(e) => onMusic(`${kind}:${e.target.value}`)}>
            {plus && <option value="all">Putar bergantian, ganti tiap 3 menit</option>}
            {(plus ? tracks : tracks.slice(0, 1)).map((t, i) => <option key={t} value={i}>{t}</option>)}
          </select>
          {!plus && <Link href="/fitur-plus" className="mt-1 block text-brand">🔒 {tracks.length - 1} lagu lagi di Plus</Link>}
        </label>
      )}
      {kind === "youtube" && (
        <label className="block text-xs font-semibold text-muted">
          Link lagu atau playlist YouTube
          <input className="input mt-1" type="url" inputMode="url" value={youtube} onChange={(e) => onYoutube(e.target.value)} placeholder="https://youtu.be/..." />
          {youtube && !youtubeEmbed(youtube) && <span className="mt-1 block text-danger">Link itu belum dikenali. Salin dari tombol Bagikan di YouTube.</span>}
        </label>
      )}
      {kind === "none" && <p className="text-xs text-muted">Mau pakai Spotify atau aplikasi lain? Putar di sana, lalu kembali ke sini.</p>}
    </div>
  );
}
