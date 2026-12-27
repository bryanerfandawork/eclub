"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AYAT, SURAT, ayatKe } from "@/lib/quran";

/** Rekaman per ayat. Sumber utama Islamic Network, cadangan EveryAyah bila yang pertama tidak menjawab. */
export const QARI = [
  { key: "alafasy", name: "Mishary Alafasy", hint: "Merdu dan paling dikenal", id: "ar.alafasy", kbps: 64, alt: "Alafasy_64kbps" },
  { key: "husary", name: "Mahmoud Al-Husary", hint: "Pelan dan jelas, cocok untuk belajar", id: "ar.husary", kbps: 64, alt: "Husary_64kbps" },
  { key: "abdulbasit", name: "Abdul Basit (murattal)", hint: "Tenang dan syahdu", id: "ar.abdulbasitmurattal", kbps: 64, alt: "Abdul_Basit_Murattal_64kbps" },
] as const;
export const qariOf = (k: string) => QARI.find((q) => q.key === k) ?? QARI[0];
const p3 = (n: number) => String(n).padStart(3, "0");
export const alamat = (k: string, g: number, alt: boolean) => {
  const q = qariOf(k);
  const [s, a] = ayatKe(g);
  return alt ? `https://everyayah.com/data/${q.alt}/${p3(s)}${p3(a)}.mp3` : `https://cdn.islamic.network/quran/audio/${q.kbps}/${q.id}/${g}.mp3`;
};

type Opt = { qari: string; speed: number; ulang: number; tiru: boolean };

/**
 * Suara penuntun: membaca ayat demi ayat, dan layar mengikuti. `onAyat` dipanggil setiap ayat baru mulai.
 * "Menirukan" = diam sebentar sepanjang ayat tadi supaya pembaca bisa mengulang.
 */
export function useAudio(opt: Opt, onAyat: (g: number) => void, onAkhir: () => void, onError: () => void) {
  const [now, setNow] = useState<number | null>(null);
  const [state, setState] = useState<"off" | "play" | "wait" | "pause">("off");
  const el = useRef<HTMLAudioElement | null>(null);
  const cur = useRef<{ g: number; kali: number; alt: boolean; /** Bismillah pembuka surat, sebelum ayat 1. */ buka: boolean } | null>(null);
  const jeda = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = useRef({ opt, onAyat, onAkhir, onError });
  live.current = { opt, onAyat, onAkhir, onError };

  const stop = useCallback(() => {
    if (jeda.current) clearTimeout(jeda.current);
    jeda.current = null;
    cur.current = null;
    el.current?.pause();
    setNow(null);
    setState("off");
  }, []);

  const muat = useCallback(
    (g: number, buka: boolean, kali = 0, alt = false) => {
      const a = el.current;
      if (!a) return;
      cur.current = { g, kali, alt, buka };
      a.src = alamat(live.current.opt.qari, buka ? 1 : g, alt);
      a.playbackRate = live.current.opt.speed;
      setNow(g);
      setState("play");
      a.play().catch((e: Error) => {
        // Diganti ayat lain sebelum sempat berbunyi: bukan kesalahan.
        if (e.name === "NotAllowedError") setState("pause");
      });
      if (!buka && g < AYAT && kali === 0) new Audio(alamat(live.current.opt.qari, g + 1, alt)).preload = "auto";
      if ("mediaSession" in navigator) {
        const [s, ay] = ayatKe(g);
        navigator.mediaSession.metadata = new MediaMetadata({ title: `${SURAT[s - 1].n} ayat ${ay}`, artist: qariOf(live.current.opt.qari).name, album: "Al-Qur'an di EClub", artwork: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] });
      }
    },
    [],
  );

  const play = useCallback(
    (g: number) => {
      if (jeda.current) clearTimeout(jeda.current);
      const [s, a] = ayatKe(g);
      live.current.onAyat(g);
      muat(g, a === 1 && s !== 1 && s !== 9);
    },
    [muat],
  );
  const pause = useCallback(() => {
    if (jeda.current) clearTimeout(jeda.current);
    jeda.current = null;
    el.current?.pause();
    setState((s) => (s === "off" ? s : "pause"));
  }, []);
  const resume = useCallback(() => {
    const c = cur.current;
    if (!c || !el.current) return;
    // Dijeda saat giliran menirukan: ayat yang sama dibaca lagi dari awal.
    if (el.current.ended) return muat(c.g, false, c.kali, c.alt);
    setState("play");
    el.current.play().catch(() => setState("pause"));
  }, [muat]);

  useEffect(() => {
    const a = new Audio();
    a.preload = "auto";
    el.current = a;
    const next = () => {
      const c = cur.current;
      if (!c) return;
      if (c.buka) return muat(c.g, false, 0, c.alt);
      const { ulang } = live.current.opt;
      if (c.kali + 1 < ulang) return muat(c.g, false, c.kali + 1, c.alt);
      if (c.g >= AYAT) {
        stop();
        return live.current.onAkhir();
      }
      const [s, ay] = ayatKe(c.g + 1);
      live.current.onAyat(c.g + 1);
      muat(c.g + 1, ay === 1 && s !== 9, 0, c.alt);
    };
    const ended = () => {
      const c = cur.current;
      if (!c) return;
      if (!live.current.opt.tiru || c.buka) return next();
      setState("wait");
      jeda.current = setTimeout(next, Math.min(90_000, ((a.duration || 4) * 1000) / live.current.opt.speed + 800));
    };
    const gagal = () => {
      const c = cur.current;
      if (!c) return;
      if (!c.alt && navigator.onLine) return muat(c.g, c.buka, c.kali, true);
      stop();
      live.current.onError();
    };
    const luar = () => cur.current && !a.ended && setState("pause");
    a.addEventListener("ended", ended);
    a.addEventListener("error", gagal);
    a.addEventListener("pause", luar);
    if ("mediaSession" in navigator) {
      const ms = navigator.mediaSession;
      const geser = (n: number) => () => {
        const g = (cur.current?.g ?? 0) + n;
        if (cur.current && g >= 1 && g <= AYAT) play(g);
      };
      ms.setActionHandler("nexttrack", geser(1));
      ms.setActionHandler("previoustrack", geser(-1));
      ms.setActionHandler("pause", pause);
      ms.setActionHandler("play", resume);
    }
    return () => {
      if (jeda.current) clearTimeout(jeda.current);
      cur.current = null;
      a.pause();
      a.removeAttribute("src");
      el.current = null;
      if ("mediaSession" in navigator) {
        for (const k of ["nexttrack", "previoustrack", "pause", "play"] as const) navigator.mediaSession.setActionHandler(k, null);
        navigator.mediaSession.metadata = null;
      }
    };
  }, [muat, pause, play, resume, stop]);

  useEffect(() => {
    if (el.current) el.current.playbackRate = opt.speed;
  }, [opt.speed]);
  // Ganti qari saat sedang membaca: ayat yang sama diulang dengan suara baru.
  useEffect(() => {
    if (cur.current && !el.current?.paused) muat(cur.current.g, false);
  }, [opt.qari, muat]);

  return { now, state, play, pause, resume, stop };
}
