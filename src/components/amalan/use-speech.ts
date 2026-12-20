"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Pengenalan suara bawaan browser (Web Speech API). Suara TIDAK direkam dan TIDAK dikirim ke server EClub;
 * pengenalannya dikerjakan fitur bawaan HP/browser. Tidak didukung (mis. iPhone/Firefox) = pakai tombol tahan.
 * Chrome berhenti sendiri setelah hening, jadi dinyalakan ulang otomatis selama permainan berjalan.
 * Respon cepat (Ridha, 20 Des 2026): hasil sementara (interim) ikut dikirim, jadi avatar bergerak begitu kata
 * pertama terdengar, tanpa menunggu jeda akhir kalimat. Kunci `key` unik per potongan ucapan supaya tidak dihitung dua kali.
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
};

function ctor(): (new () => Rec) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useSpeech(onHeard: (text: string, key: string, isFinal: boolean) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voice, setVoice] = useState(false);
  const rec = useRef<Rec | null>(null);
  const want = useRef(false);
  const session = useRef(0);
  const cb = useRef(onHeard);
  cb.current = onHeard;

  useEffect(() => {
    // iOS Safari punya webkitSpeechRecognition tapi sering tidak stabil di PWA; tetap dicoba, tombol tahan selalu ada.
    setSupported(!!ctor());
    return () => {
      want.current = false;
      rec.current?.abort();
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
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          cb.current(res[0].transcript, `${session.current}-${i}`, res.isFinal);
        }
      };
      r.onspeechstart = () => {
        setVoice(true);
        setTimeout(() => setVoice(false), 600);
      };
      r.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") {
          want.current = false;
          setError("Izin mikrofon belum diberikan. Pakai tombol tahan di bawah, atau izinkan mikrofon di pengaturan browser.");
        } else if (e.error === "network") {
          setError("Pengenal suara butuh internet. Pakai tombol tahan dulu ya.");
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
      /* sudah berjalan */
    }
    setListening(true);
    return true;
  }, []);

  const stop = useCallback(() => {
    want.current = false;
    rec.current?.stop();
    setListening(false);
  }, []);

  return { supported, listening, error, voice, start, stop };
}
