"use client";

import { useEffect, useState } from "react";
import { STUCK_EVENT } from "@/lib/safe-action";
import { usePathname } from "next/navigation";

/**
 * Pengaman untuk SEMUA tombol simpan di aplikasi: begitu form (server action) dikirim,
 * tombol yang ditekan langsung tampak "sedang memproses" (spinner kecil + tidak bisa
 * ditekan dua kali), dan garis progres di atas layar berjalan. Kembali normal saat
 * form selesai (React mereset form), halaman berpindah, atau paling lama 15 detik.
 * 20 Des: lewat 5 detik muncul tulisan "Masih menyimpan…"; lewat 15 detik muncul tombol
 * "Muat ulang" (data biasanya sudah tersimpan, hanya koneksi HP yang macet).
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
        if (!btn.isConnected || Date.now() - started > 15000) {
          clearInterval(tick);
          if (btn.isConnected) window.dispatchEvent(new Event(STUCK_EVENT));
          done();
        }
      }, 400);
    };
    // Fase bubble di window: berjalan sesudah React, jadi form yang dibatalkan validasi tidak ikut.
    window.addEventListener("submit", onSubmit as EventListener);
    return () => window.removeEventListener("submit", onSubmit as EventListener);
  }, []);

  return <SlowNotice />;
}

/** Penjelasan saat simpan lama: tidak membiarkan anggota menunggu tanpa kejelasan. */
function SlowNotice() {
  const [mode, setMode] = useState<"" | "slow" | "stuck">("");
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const onBusy = () => {
      clearTimeout(t);
      t = setTimeout(() => setMode((m) => m || "slow"), 5000);
    };
    const onIdle = () => {
      clearTimeout(t);
      setMode((m) => (m === "slow" ? "" : m));
    };
    const onStuck = () => {
      clearTimeout(t);
      setMode("stuck");
    };
    window.addEventListener("eclub:busy", onBusy);
    window.addEventListener("eclub:idle", onIdle);
    window.addEventListener(STUCK_EVENT, onStuck);
    return () => {
      clearTimeout(t);
      window.removeEventListener("eclub:busy", onBusy);
      window.removeEventListener("eclub:idle", onIdle);
      window.removeEventListener(STUCK_EVENT, onStuck);
    };
  }, []);
  if (!mode) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-24 z-[80] mx-auto max-w-md rounded-2xl border border-line bg-white p-3 text-sm shadow-lg lg:bottom-6">
      {mode === "slow" ? (
        <p className="text-muted">⏳ Masih menyimpan… sinyal sedang lambat, mohon tunggu sebentar.</p>
      ) : (
        <div className="flex items-center gap-3">
          <p className="flex-1 text-heading">Koneksi lambat. Data Anda kemungkinan sudah tersimpan. Muat ulang untuk melihatnya.</p>
          <button type="button" className="btn-primary px-3 py-2 text-xs" data-no-busy onClick={() => window.location.reload()}>
            Muat ulang
          </button>
          <button type="button" aria-label="Tutup" className="px-1 text-muted" onClick={() => setMode("")}>
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
