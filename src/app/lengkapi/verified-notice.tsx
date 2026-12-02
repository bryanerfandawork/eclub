"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink } from "lucide-react";
import { chromeIntentUrl, isAndroid, isInAppBrowser } from "@/lib/browser";

/** Muncul sekali setelah tautan verifikasi email diklik. */
export function VerifiedNotice({ fromApp }: { fromApp: boolean }) {
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    setInApp(isAndroid() && (fromApp || isInAppBrowser()));
    // Bersihkan ?verified dari alamat supaya tidak muncul lagi saat dimuat ulang.
    history.replaceState(null, "", "/lengkapi");
  }, [fromApp]);

  return (
    <div className="mt-6 rounded-2xl border border-success/30 bg-white p-4 text-sm">
      <p className="flex items-center gap-2 font-bold text-heading">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> Email terverifikasi, akun Anda sudah aktif
      </p>
      {inApp ? (
        <>
          <p className="mt-2 leading-relaxed text-muted">
            Halaman ini terbuka dari dalam aplikasi Gmail. Supaya tidak hilang saat Gmail ditutup dan notifikasi bisa aktif, lanjutkan di aplikasi Chrome.
          </p>
          <a href={chromeIntentUrl("/lengkapi")} className="btn-primary mt-3 w-full py-2.5">
            <ExternalLink className="h-4 w-4" /> Lanjutkan di Chrome
          </a>
          <p className="mt-2 text-center text-xs text-muted">Atau isi langsung di bawah ini. Cukup pakai salah satu.</p>
        </>
      ) : (
        <p className="mt-2 leading-relaxed text-muted">
          Lanjutkan pengisian di halaman ini. Jika halaman pendaftaran EClub masih terbuka di tab atau jendela lain, boleh ditutup.
        </p>
      )}
    </div>
  );
}
