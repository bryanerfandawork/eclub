"use client";

import { useActionState as useReactActionState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { safe } from "./safe-action";

/**
 * Pengganti useActionState dari React untuk semua form EClub (20 Des):
 * 1. Selalu memakai pengaman safe(): tombol tidak berputar lebih dari 15 detik.
 * 2. Respons cepat: action yang mengembalikan { refresh: true } tidak menunggu halaman
 *    digambar ulang di server. Tombol langsung selesai, lalu halaman diperbarui di belakang.
 */
export function useActionState<State, Payload>(
  action: (state: Awaited<State>, payload: Payload) => State | Promise<State>,
  initialState: Awaited<State>,
  permalink?: string,
  opts?: { slowMs?: number },
): [state: Awaited<State>, dispatch: (payload: Payload) => void, isPending: boolean] {
  const router = useRouter();
  const run = useMemo(() => {
    const guarded = safe(action as (s: Awaited<State>, p: Payload) => Promise<Awaited<State>>, opts?.slowMs);
    return async (s: Awaited<State>, p: Payload) => {
      const res = await guarded(s, p);
      if (res && typeof res === "object" && (res as { refresh?: unknown }).refresh) setTimeout(() => router.refresh(), 0);
      return res;
    };
  }, [action, router, opts?.slowMs]);
  return useReactActionState(run, initialState, permalink);
}
