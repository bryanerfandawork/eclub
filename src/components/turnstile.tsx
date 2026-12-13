"use client";

import { useEffect, useRef } from "react";

/**
 * Pengaman anti robot (Cloudflare Turnstile). Hanya tampil kalau NEXT_PUBLIC_TURNSTILE_SITE_KEY diisi
 * di Vercel, jadi login/daftar tetap jalan normal sebelum kunci dipasang.
 * Biasanya tidak perlu klik apa pun (mode "Managed"/"Invisible"); kotak hanya muncul kalau Cloudflare ragu.
 * Di dalam <form>, Turnstile menambah input tersembunyi "cf-turnstile-response" (dibaca captchaFrom() di server).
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

export function Turnstile({ resetOn, onToken, className = "" }: { resetOn?: unknown; onToken?: (token: string) => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const cb = useRef(onToken);
  cb.current = onToken;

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
          callback: (token: string) => cb.current?.(token),
          "expired-callback": () => cb.current?.(""),
          "error-callback": () => cb.current?.(""),
        });
      })
      .catch(() => {});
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
      cb.current?.("");
      window.turnstile.reset(widget.current);
    }
  }, [resetOn]);

  if (!SITE_KEY) return null;
  return <div ref={box} className={`flex justify-center empty:hidden ${className}`} />;
}
