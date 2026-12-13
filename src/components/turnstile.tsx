"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Pengaman anti robot (Cloudflare Turnstile). Hanya tampil kalau NEXT_PUBLIC_TURNSTILE_SITE_KEY diisi
 * di Vercel, jadi login/daftar tetap jalan normal sebelum kunci dipasang.
 * Biasanya tidak perlu klik apa pun (mode "Managed"/"Invisible"); kotak hanya muncul kalau Cloudflare ragu.
 * Di dalam <form>, komponen ini menaruh input tersembunyi "cf-turnstile-response" (dibaca captchaFrom() di server).
 * Kalau gagal (mis. hostname belum didaftarkan), pesan + kode error ditampilkan, tidak diam saja.
 * Token hanya sekali pakai: ganti nilai `resetOn` (mis. state hasil submit) supaya token baru dibuat.
 */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
export const turnstileOn = !!SITE_KEY;

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loader: Promise<TurnstileApi> | null = null;
function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loader) return loader;
  loader = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.defer = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile")));
    s.onerror = () => {
      loader = null;
      reject(new Error("turnstile"));
    };
    document.head.appendChild(s);
  });
  return loader;
}

/** Arti kode error Turnstile yang paling sering, untuk pesan yang bisa ditindaklanjuti. */
function errorHint(code: string): string {
  if (code.startsWith("1102")) return "alamat situs ini belum didaftarkan di Cloudflare (Hostname)";
  if (code.startsWith("1101") || code.startsWith("4000")) return "kunci situs (Site Key) tidak cocok";
  if (code === "script") return "pengaman tidak bisa dimuat. Cek koneksi atau matikan pemblokir iklan";
  return "pengecekan tidak berhasil";
}

export function Turnstile({ resetOn, onToken, className = "" }: { resetOn?: unknown; onToken?: (token: string) => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const cb = useRef(onToken);
  cb.current = onToken;
  const [token, setToken] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [waitLong, setWaitLong] = useState(false);
  const give = (t: string) => {
    setToken(t);
    cb.current?.(t);
  };

  useEffect(() => {
    if (!SITE_KEY || !box.current) return;
    let gone = false;
    loadScript()
      .then((t) => {
        if (gone || !box.current || widget.current) return;
        widget.current = t.render(box.current, {
          sitekey: SITE_KEY,
          language: "id",
          appearance: "interaction-only",
          // Token disimpan di input tersembunyi milik kita sendiri (di bawah), supaya tidak ikut
          // terhapus saat form di-reset setelah submit.
          "response-field": false,
          callback: (tk: string) => {
            setErr(null);
            give(tk);
          },
          "expired-callback": () => give(""),
          "error-callback": (code: string | number) => {
            give("");
            setErr(String(code ?? ""));
            return true;
          },
        });
      })
      .catch(() => !gone && setErr("script"));
    return () => {
      gone = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, []);

  // Setelah submit (berhasil atau gagal) token lama sudah terpakai: minta token baru.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (widget.current && window.turnstile) {
      give("");
      setErr(null);
      window.turnstile.reset(widget.current);
    }
  }, [resetOn]);

  // Kalau setelah 6 detik belum ada token, beri tahu pengguna (jangan diam saja).
  useEffect(() => {
    if (!SITE_KEY || token) return setWaitLong(false);
    const id = setTimeout(() => setWaitLong(true), 6000);
    return () => clearTimeout(id);
  }, [token]);

  function retry() {
    setErr(null);
    if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
    else window.location.reload();
  }

  if (!SITE_KEY) return null;
  return (
    <div className={className}>
      <input type="hidden" name="cf-turnstile-response" value={token} />
      <div ref={box} className="flex justify-center empty:hidden" />
      {err !== null ? (
        <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-heading">
          Pengecekan keamanan gagal: {errorHint(err)}{err && err !== "script" ? ` (kode ${err})` : ""}.{" "}
          <button type="button" onClick={retry} className="font-semibold text-brand underline">Coba lagi</button>
        </p>
      ) : !token && waitLong ? (
        <p className="mt-2 text-center text-xs text-muted">
          Memeriksa keamanan…{" "}
          <button type="button" onClick={retry} className="font-semibold text-brand underline">Ulangi</button>
        </p>
      ) : null}
    </div>
  );
}
