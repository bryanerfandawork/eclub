"use client";

import { useEffect, useState } from "react";
import { isPaintError, isStaleAppError, reloadOnce } from "@/lib/stale-app";

/**
 * Pengganti layar putih "Application error". Bila penyebabnya versi aplikasi baru
 * (tab lama masih terbuka) atau halaman gagal dirangkai saat dibuka, halaman dimuat ulang otomatis. Selain itu tampil pesan ramah + tombol "Muat ulang".
 */
export function AppCrash({ error, reset }: { error: Error & { digest?: string }; reset?: () => void }) {
  const stale = isStaleAppError(error);
  const again = stale || isPaintError(error);
  const [reloading, setReloading] = useState(again);

  useEffect(() => {
    console.error(error);
    if (again && !reloadOnce()) setReloading(false);
  }, [error, again]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-4xl">{reloading ? "🔄" : "😅"}</p>
      <h1 className="mt-3 text-xl font-bold text-ink">{reloading ? (stale ? "Memuat versi terbaru…" : "Sebentar ya…") : "Ups, halaman ini tersendat"}</h1>
      <p className="mt-2 text-sm text-muted">
        {reloading
          ? stale ? "EClub baru saja diperbarui. Sebentar, halaman dimuat ulang otomatis." : "Halaman dimuat ulang otomatis."
          : "Data Anda aman. Tekan Muat ulang. Kalau masih muncul, buka Hari ini lalu coba lagi."}
      </p>
      {!reloading && (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              try {
                sessionStorage.removeItem("eclub_auto_reload_at");
              } catch {}
              window.location.reload();
            }}
          >
            Muat ulang
          </button>
          {reset && (
            <a href="/today" className="btn-ghost px-4 py-2">
              Ke Hari ini
            </a>
          )}
        </div>
      )}
    </div>
  );
}

/** Menangkap error di luar tampilan (mis. file JS gagal dimuat setelah update) lalu muat ulang sekali. */
export function StaleReloader() {
  useEffect(() => {
    const check = (reason: unknown) => {
      if (isStaleAppError(reason)) reloadOnce();
    };
    const onError = (e: ErrorEvent) => check(e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => check(e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
