"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Pengenalan suara bawaan browser (Web Speech API). Suara TIDAK direkam dan TIDAK dikirim ke server EClub;
 * pengenalannya dikerjakan fitur bawaan HP/browser. Tidak didukung (mis. iPhone/Firefox) = pakai mode Ketuk tasbih.
 * Chrome berhenti sendiri setelah hening, jadi dinyalakan ulang otomatis selama permainan berjalan.
 *
 * Respon cepat (Ridha, 20-21 Des 2026):
 * - Hasil sementara (interim) ikut dikirim, jadi avatar bergerak begitu kata terdengar, tanpa menunggu jeda.
 * - Setiap hasil membawa SEMUA potongan ucapan di sesi ini (`segments`), dan pemanggil menghitung total sesi lalu
 *   menambah selisihnya saja. Ini juga aman untuk Chrome Android yang kadang mengulang potongan sebelumnya
 *   di potongan berikutnya (potongan yang menjadi awal potongan sesudahnya dibuang).
 * - `voice` menyala saat HP mendengar suara (speechstart / ada hasil baru), dipakai untuk animasi "mendengar".
 */
type Rec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onspeechend?: (() => void) | null;
};

function ctor(): (new () => Rec) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Buang potongan yang hanya awal dari potongan berikutnya (pola Chrome Android). */
export function dedupeSegments(list: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < list.length; i++) {
    const cur = list[i].trim().toLowerCase();
    const next = list[i + 1]?.trim().toLowerCase();
    if (cur && next && next.startsWith(cur)) continue;
    if (cur) out.push(list[i]);
  }
  return out;
}

export function useSpeech(onHeard: (segments: string[], session: number, isFinal: boolean) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voice, setVoice] = useState(false);
  const rec = useRef<Rec | null>(null);
  const want = useRef(false);
  const session = useRef(0);
  const voiceT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cb = useRef(onHeard);
  cb.current = onHeard;

  const pulse = useCallback((ms: number) => {
    setVoice(true);
    if (voiceT.current) clearTimeout(voiceT.current);
    voiceT.current = setTimeout(() => setVoice(false), ms);
  }, []);

  useEffect(() => {
    // iOS Safari punya webkitSpeechRecognition tapi sering tidak stabil di PWA; tetap dicoba, mode ketuk selalu ada.
    setSupported(!!ctor());
    return () => {
      want.current = false;
      rec.current?.abort();
      if (voiceT.current) clearTimeout(voiceT.current);
    };
  }, []);

  const start = useCallback(() => {
    const C = ctor();
    if (!C) return false;
    setError(null);
    want.current = true;
    if (!rec.current) {
      const r = new C();
      r.lang = "id-ID";
      r.continuous = true;
      r.interimResults = true;
      r.maxAlternatives = 1;
      r.onresult = (e) => {
        const all: string[] = [];
        let fin = true;
        for (let i = 0; i < e.results.length; i++) {
          all.push(e.results[i][0].transcript);
          if (i >= e.resultIndex && !e.results[i].isFinal) fin = false;
        }
        pulse(700);
        cb.current(dedupeSegments(all), session.current, fin);
      };
      r.onspeechstart = () => pulse(1500);
      r.onspeechend = () => {
        if (voiceT.current) clearTimeout(voiceT.current);
        setVoice(false);
      };
      r.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") {
          want.current = false;
          setError("Izin mikrofon belum diberikan. Pakai mode Ketuk tasbih, atau izinkan mikrofon di pengaturan browser.");
        } else if (e.error === "network") {
          setError("Pengenal suara butuh internet. Pakai mode Ketuk tasbih dulu ya.");
        }
      };
      r.onend = () => {
        if (want.current) {
          session.current++;
          try {
            r.start();
            return;
          } catch {
            /* dicoba lagi saat ditekan */
          }
        }
        setListening(false);
      };
      rec.current = r;
    }
    try {
      session.current++;
      rec.current.start();
    } catch {
      // Sudah berjalan: hasil tetap memakai sesi lama supaya tidak dihitung dua kali.
      session.current--;
    }
    setListening(true);
    return true;
  }, [pulse]);

  const stop = useCallback(() => {
    want.current = false;
    rec.current?.stop();
    setListening(false);
    setVoice(false);
  }, []);

  return { supported, listening, error, voice, start, stop };
}
