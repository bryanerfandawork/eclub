"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Tombol kembali di HP untuk layar penuh yang bukan halaman sendiri (penghitung, permainan). Ridha, 26 Des 2026.
 * Kembali = menutup layar itu dan balik ke daftar di belakangnya, bukan keluar dari halaman.
 * `confirm` ditanya dulu: false = tetap di layar (mungkin hanya kepencet).
 * Pakai fungsi yang dikembalikan untuk menutup dari tombol, supaya riwayat browser ikut bersih.
 */
export function useBackGuard(onLeave: () => void, confirm?: () => boolean | Promise<boolean>) {
  const cb = useRef({ onLeave, confirm });
  cb.current = { onLeave, confirm };
  const leaving = useRef(false);

  useEffect(() => {
    const mark = () => {
      if (!window.history.state?.eclubLayar) window.history.pushState({ eclubLayar: true }, "");
    };
    let asking = false;
    const onPop = async () => {
      if (leaving.current) return cb.current.onLeave();
      // Kembalikan dulu penandanya, supaya tekan kembali berikutnya tidak keluar dari halaman.
      mark();
      if (asking) return;
      asking = true;
      const yes = (await cb.current.confirm?.()) ?? true;
      asking = false;
      if (!yes) return;
      leaving.current = true;
      window.history.back();
    };
    leaving.current = false;
    mark();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return useCallback(() => {
    if (leaving.current) return;
    if (!window.history.state?.eclubLayar) return cb.current.onLeave();
    leaving.current = true;
    window.history.back();
  }, []);
}
