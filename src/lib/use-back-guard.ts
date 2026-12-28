"use client";

import { useCallback, useRef } from "react";
import { stepBack, useBackLayer } from "@/lib/back-layer";

/**
 * Tombol kembali di HP untuk layar penuh yang bukan halaman sendiri (penghitung, permainan). Ridha, 26 Des 2026.
 * Kembali = menutup layar itu dan balik ke daftar di belakangnya, bukan keluar dari halaman.
 * `confirm` ditanya dulu: false = tetap di layar (mungkin hanya kepencet).
 * Pakai fungsi yang dikembalikan untuk menutup dari tombol: `onLeave` baru berjalan setelah riwayat browser bersih,
 * jadi aman bila `onLeave` membuka halaman lain. Pop-up biasa cukup memakai `BackLayer`.
 */
export function useBackGuard(onLeave: () => void, confirm?: () => boolean | Promise<boolean>) {
  const cb = useRef({ onLeave, confirm });
  cb.current = { onLeave, confirm };
  const leaving = useRef(false);
  const asking = useRef(false);

  const layer = useBackLayer(true, async () => {
    if (leaving.current) return cb.current.onLeave();
    if (asking.current) return;
    asking.current = true;
    const yes = (await cb.current.confirm?.()) ?? true;
    asking.current = false;
    if (!yes || leaving.current) return;
    leaving.current = true;
    cb.current.onLeave();
  });

  return useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (!stepBack(layer.current)) cb.current.onLeave();
  }, [layer]);
}
