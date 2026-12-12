"use client";

import { useEffect, useState } from "react";
import { fmtClock, MAX_SESSION } from "@/lib/worktime";

/**
 * Jam timer kerja yang berdetak (SQL 076).
 * base = detik dari sesi yang sudah selesai; since = awal sesi yang sedang berjalan (null = dijeda).
 */
export function LiveClock({ base, since, className }: { base: number; since: string | null; className?: string }) {
  const calc = () => base + (since ? Math.min(MAX_SESSION, Math.max(0, Math.floor((Date.now() - Date.parse(since)) / 1000))) : 0);
  const [sec, setSec] = useState(calc);
  useEffect(() => {
    setSec(calc());
    if (!since) return;
    const t = setInterval(() => setSec(calc()), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, since]);
  return (
    <span className={`font-mono tabular-nums ${className ?? ""}`} suppressHydrationWarning>
      {fmtClock(sec)}
    </span>
  );
}
