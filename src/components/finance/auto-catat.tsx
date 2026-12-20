"use client";

import { useEffect } from "react";
import { openQuickAdd } from "./quick-add";

/** Buka lembar Catat otomatis dengan catatan terisi (dari saran Linimasa). */
export function AutoCatat({ note }: { note: string }) {
  useEffect(() => {
    const t = setTimeout(() => openQuickAdd({ note }), 400);
    return () => clearTimeout(t);
  }, [note]);
  return null;
}
