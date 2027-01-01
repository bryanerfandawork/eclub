"use client";

import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { BackLayer } from "@/lib/back-layer";

/**
 * Satu jendela konfirmasi untuk SEMUA tombol hapus di aplikasi.
 *
 * Cara pakai di form (server action): beri `data-confirm="Yakin hapus …?"` pada <form>
 * atau pada tombol submit-nya. Opsional: `data-confirm-ok="Ya, keluarkan"` untuk teks tombol.
 * Saat form dikirim, pengiriman ditahan dulu dan muncul jendela "Batal / Ya, hapus".
 * Kalau dipilih Ya, form dikirim ulang seperti biasa (loading FormBusy tetap jalan).
 *
 * Bukan hapus (mis. "Ini pekerjaan untuk besok. Kerjakan hari ini?"): tambah `data-confirm-tone="info"`.
 *
 * Cara pakai di kode client: `if (await askConfirm("Yakin hapus …?")) { … }`.
 */
type Ask = { message: string; ok?: string; /** "info" = bukan hapus (warna biasa, tanpa ikon tempat sampah). */ tone?: string; resolve: (yes: boolean) => void };

const EVT = "eclub:confirm";
const passed = new WeakSet<HTMLFormElement>();

export function askConfirm(message: string, ok?: string, tone?: string): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent<Ask>(EVT, { detail: { message, ok, tone, resolve } }));
  });
}

export function ConfirmHost() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onAsk = (e: Event) => setAsk((e as CustomEvent<Ask>).detail);
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      if (passed.has(form)) {
        passed.delete(form);
        return;
      }
      const btn = e.submitter as HTMLButtonElement | null;
      const message = btn?.dataset.confirm ?? form.dataset.confirm;
      if (!message) return;
      // Tahan dulu: jangan sampai ke React (server action) sebelum orangnya yakin.
      e.preventDefault();
      e.stopImmediatePropagation();
      const ok = btn?.dataset.confirmOk ?? form.dataset.confirmOk;
      const tone = btn?.dataset.confirmTone ?? form.dataset.confirmTone;
      setAsk({
        message,
        ok,
        tone,
        resolve: (yes) => {
          if (!yes || !form.isConnected) return;
          passed.add(form);
          if (btn && btn.form === form) form.requestSubmit(btn);
          else form.requestSubmit();
        },
      });
    };
    window.addEventListener(EVT, onAsk);
    // Fase capture di window: berjalan sebelum React dan sebelum FormBusy.
    window.addEventListener("submit", onSubmit as EventListener, true);
    return () => {
      window.removeEventListener(EVT, onAsk);
      window.removeEventListener("submit", onSubmit as EventListener, true);
    };
  }, []);

  useEffect(() => {
    if (!ask) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask]);

  function close(yes: boolean) {
    const a = ask;
    setAsk(null);
    a?.resolve(yes);
  }

  if (!ask) return null;
  const info = ask.tone === "info" || ask.tone === "fokus";
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={() => close(false)} role="presentation">
      <BackLayer onBack={() => close(false)} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="eclub-confirm-msg"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${info ? "bg-gold-soft text-lg" : "bg-danger/10 text-danger"}`}>
            {ask.tone === "fokus" ? "🍅" : info ? "📅" : <Trash2 className="h-5 w-5" />}
          </span>
          <div>
            <p id="eclub-confirm-msg" className="font-semibold text-ink">{ask.message}</p>
            {!info && <p className="mt-1 text-sm text-muted">Kalau tidak sengaja, tekan Batal.</p>}
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button ref={cancelRef} type="button" onClick={() => close(false)} className="rounded-xl border border-line bg-white px-3 py-2.5 font-semibold text-ink">
            Batal
          </button>
          <button type="button" onClick={() => close(true)} className={`rounded-xl px-3 py-2.5 font-semibold text-white ${info ? "bg-brand" : "bg-danger"}`}>
            {ask.ok ?? (info ? "Ya, lanjut" : "Ya, hapus")}
          </button>
        </div>
      </div>
    </div>
  );
}
