"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Pengaman untuk SEMUA tombol simpan di aplikasi: begitu form (server action) dikirim,
 * tombol yang ditekan langsung tampak "sedang memproses" (spinner kecil + tidak bisa
 * ditekan dua kali), dan garis progres di atas layar berjalan. Kembali normal saat
 * form selesai (React mereset form), halaman berpindah, atau paling lama 20 detik.
 * Tombol yang sudah punya tampilan loading sendiri (SubmitButton/PendingButton) tetap aman.
 */
const busy = new Set<HTMLButtonElement>();

function isActionForm(form: HTMLFormElement) {
  const act = form.getAttribute("action") ?? "";
  return act.startsWith("javascript:") || !!form.querySelector('input[name^="$ACTION_"]');
}

function clear(btn: HTMLButtonElement) {
  if (!busy.has(btn)) return;
  busy.delete(btn);
  btn.removeAttribute("data-busy");
  btn.removeAttribute("aria-busy");
  if (btn.dataset.busyDisabled) {
    btn.disabled = false;
    delete btn.dataset.busyDisabled;
  }
  if (!busy.size) window.dispatchEvent(new Event("eclub:idle"));
}

export function FormBusy() {
  const pathname = usePathname();

  useEffect(() => {
    busy.forEach(clear);
  }, [pathname]);

  useEffect(() => {
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      if (!(form instanceof HTMLFormElement) || form.dataset.noBusy !== undefined || !isActionForm(form)) return;
      const btn = (e.submitter as HTMLButtonElement | null) ?? form.querySelector<HTMLButtonElement>('button[type="submit"],button:not([type])');
      if (!btn || btn.tagName !== "BUTTON" || busy.has(btn)) return;
      busy.add(btn);
      btn.setAttribute("data-busy", "");
      btn.setAttribute("aria-busy", "true");
      window.dispatchEvent(new Event("eclub:busy"));
      // Dinonaktifkan sesudah React membaca isi form (supaya nilai tombol tetap terkirim).
      setTimeout(() => {
        if (busy.has(btn) && !btn.disabled) {
          btn.disabled = true;
          btn.dataset.busyDisabled = "1";
        }
      }, 0);
      const done = () => clear(btn);
      form.addEventListener("reset", done, { once: true });
      const started = Date.now();
      const tick = setInterval(() => {
        if (!busy.has(btn)) return clearInterval(tick);
        if (!btn.isConnected || Date.now() - started > 20000) {
          clearInterval(tick);
          done();
        }
      }, 400);
    };
    // Fase bubble di window: berjalan sesudah React, jadi form yang dibatalkan validasi tidak ikut.
    window.addEventListener("submit", onSubmit as EventListener);
    return () => window.removeEventListener("submit", onSubmit as EventListener);
  }, []);

  return null;
}
