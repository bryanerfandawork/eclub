"use client";

export function b64ToUint8(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Langkah browser yang kadang tidak pernah selesai (mis. Chrome laptop, izin notifikasi macOS mati): batasi waktunya. */
export class Timeout extends Error {}
export function within<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Timeout()), ms);
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    );
  });
}

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/**
 * Langganan push yang baru dan pasti hidup.
 * Server tidak punya langganan untuk akun ini (mis. dihapus karena alamat lama sudah mati),
 * padahal HP masih memberi izin: langganan lama di browser bisa saja sudah mati juga, jadi dibuat ulang.
 */
export async function freshSubscription(publicKey: string): Promise<PushSubscription> {
  const reg = await within(
    (async () => {
      if (!(await navigator.serviceWorker.getRegistration())) await navigator.serviceWorker.register("/sw.js");
      return navigator.serviceWorker.ready;
    })(),
    20000,
  );
  return within(
    (async () => {
      const old = await reg.pushManager.getSubscription();
      if (old) await old.unsubscribe().catch(() => false);
      return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(publicKey) });
    })(),
    20000,
  );
}
