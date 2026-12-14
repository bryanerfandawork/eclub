"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { savePushSubscription } from "@/app/actions/push";
import { freshSubscription, pushSupported } from "@/lib/push-client";

/**
 * Akun ini belum punya notifikasi HP yang tersimpan di server.
 * Kalau HP sudah memberi izin, sambungkan ulang diam-diam dan tetap di halaman ini.
 * Kalau belum ada izin, baru buka halaman "Aktifkan notifikasi", lalu kembali ke halaman ini.
 */
export function PushHeal({ publicKey }: { publicKey: string | null }) {
  const router = useRouter();
  const path = usePathname();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const here = `${path}${window.location.search}`;
    const toGate = () => window.location.replace(`/aktifkan-notifikasi?next=${encodeURIComponent(here)}`);
    if (!publicKey || !pushSupported() || Notification.permission !== "granted") return toGate();
    (async () => {
      try {
        const sub = await freshSubscription(publicKey);
        const r = await savePushSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent);
        if (!r.ok) return toGate();
        router.refresh();
      } catch {
        toGate();
      }
    })();
  }, [path, publicKey, router]);

  return (
    <div className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
      <div>
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand" />
        <p className="mt-3 text-sm text-muted">Menyambungkan notifikasi HP…</p>
      </div>
    </div>
  );
}
