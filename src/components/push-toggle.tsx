"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Loader2, Smartphone } from "lucide-react";
import { removePushSubscription, savePushSubscription, testPushToMe } from "@/app/actions/push";
import { addPushDismiss, clearPushDismiss, isInAppBrowser, isIos, isStandalone } from "@/lib/browser";
import { NotifUnblockGuide } from "./notif-unblock-guide";
import { IosPushGuide } from "./ios-push-guide";

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

function b64ToUint8(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration();
  return existing ?? (await navigator.serviceWorker.register("/sw.js"));
}

/** Tombol aktifkan notifikasi HP. variant "card" untuk ajakan di dashboard (hilang bila sudah aktif), "settings" untuk Profil. */
export function PushToggle({ publicKey, variant = "settings" }: { publicKey: string | null; variant?: "card" | "settings" }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const check = async () => {
      const ios = isIos();
      const standalone = isStandalone();
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      // iPhone: notifikasi hanya bisa dari ikon EClub di layar utama (iOS 16.4+).
      if (ios && (!standalone || !supported)) return setState("ios-install");
      if (!supported) return setState("unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    };
    const run = () => check().catch(() => setState("unsupported"));
    run();
    // Kembali dari Pengaturan HP/browser: cek ulang tanpa muat ulang.
    const onVisible = () => document.visibilityState === "visible" && run();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  async function enable() {
    if (!publicKey) return setMsg("Notifikasi belum siap di server. Coba lagi nanti.");
    setBusy(true);
    setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        if (perm === "default") {
          addPushDismiss();
          setMsg("Jendela izin tertutup. Jika tidak muncul, ketuk ikon lonceng di kolom alamat lalu pilih Izinkan.");
        }
        setState(perm === "denied" ? "denied" : "off");
        return;
      }
      clearPushDismiss();
      const reg = await registration();
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(publicKey) }));
      const r = await savePushSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent);
      if (!r.ok) return setMsg(r.error ?? "Gagal mengaktifkan.");
      setState("on");
      await testPushToMe();
    } catch {
      setMsg("Gagal mengaktifkan notifikasi di perangkat ini.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return null;
  if (variant === "card" && (state === "on" || state === "unsupported")) return null;
  if (variant === "card" && state === "denied")
    return (
      <div className="flex items-start gap-4 rounded-2xl border border-gold/40 bg-gold-soft p-5 text-sm">
        <BellOff className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
        <p className="text-heading">
          <b>Penyemangat pagi belum aktif.</b> <span className="text-muted">Notifikasi untuk EClub sedang diblokir di browser ini. Lihat cara membukanya di </span>
          <a href="/profile#notifikasi" className="font-semibold text-brand underline">Profil</a>
          <span className="text-muted">.</span>
        </p>
      </div>
    );

  if (state === "ios-install") {
    if (variant === "card")
      return (
        <div className="flex items-start gap-4 rounded-2xl border border-gold/40 bg-gold-soft p-5">
          <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <div className="min-w-0 flex-1 text-sm text-heading">
            <p className="font-bold">Mau dapat penyemangat setiap pagi di iPhone?</p>
            <p className="mt-1 text-muted">Pasang EClub ke layar utama dulu (1 menit), lalu izinkan notifikasi dari ikonnya.</p>
            <details className="mt-2">
              <summary className="cursor-pointer font-semibold text-brand">Lihat caranya</summary>
              <IosPushGuide compact />
            </details>
          </div>
        </div>
      );
    return (
      <div id="notifikasi" className="card mt-5 scroll-mt-24 p-5 lg:p-7">
        <h2 className="font-bold text-heading">Notifikasi HP</h2>
        <p className="mt-0.5 text-xs text-muted">Penyemangat setiap pagi pukul 07.00 WIB dan kabar penting dari EClub.</p>
        <p className="mt-4 text-sm font-semibold text-heading">Di iPhone, notifikasi aktif setelah EClub dipasang ke layar utama:</p>
        <IosPushGuide />
      </div>
    );
  }

  if (variant === "card") {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-gold/40 bg-gold-soft p-5 sm:flex-row sm:items-center">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand text-white">
          <Bell className="h-5 w-5" />
        </span>
        <div className="flex-1 text-sm">
          <p className="font-bold text-heading">Dapatkan penyemangat setiap pagi</p>
          <p className="mt-0.5 text-muted">Satu kalimat motivasi muncul di HP Anda setiap pukul 07.00 WIB.</p>
          {msg && <p className="mt-1 text-danger">{msg}</p>}
        </div>
        <button onClick={enable} disabled={busy} className="btn-primary">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />} Aktifkan
        </button>
      </div>
    );
  }

  return (
    <div id="notifikasi" className="card mt-5 scroll-mt-24 p-5 lg:p-7">
      <h2 className="font-bold text-heading">Notifikasi HP</h2>
      <p className="mt-0.5 text-xs text-muted">Penyemangat setiap pagi pukul 07.00 WIB dan kabar penting dari EClub. Berlaku untuk perangkat yang sedang Anda pakai.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {state === "off" && (
          <p className="w-full text-sm text-muted">Belum aktif di perangkat ini. Dulu sempat dilewati? Tidak apa-apa, aktifkan sekarang:</p>
        )}
        {state === "on" ? (
          <>
            <span className="flex items-center gap-1.5 text-sm font-semibold text-success">
              <Bell className="h-4 w-4" /> Aktif di perangkat ini
            </span>
            <button onClick={disable} disabled={busy} className="btn-ghost py-2 text-sm">
              <BellOff className="h-4 w-4" /> Matikan
            </button>
          </>
        ) : state === "denied" ? (
          <div className="w-full text-sm">
            <p className="text-muted">Notifikasi untuk EClub sedang diblokir di perangkat ini. Cara membukanya:</p>
            <NotifUnblockGuide />
            <button onClick={() => location.reload()} className="btn-primary mt-4">
              Sudah saya izinkan, cek lagi
            </button>
          </div>
        ) : state === "unsupported" ? (
          <p className="text-sm text-muted">
            {isInAppBrowser()
              ? "Anda membuka EClub dari dalam aplikasi lain (misalnya Gmail atau WhatsApp). Buka EClub di aplikasi Chrome untuk mengaktifkan notifikasi."
              : "Browser ini belum mendukung notifikasi. Coba buka EClub di Chrome (Android/laptop) atau pasang ke layar utama."}
          </p>
        ) : (
          <button onClick={enable} disabled={busy} className="btn-primary">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />} Aktifkan notifikasi
          </button>
        )}
      </div>
      {msg && <p className="mt-2 text-sm text-danger">{msg}</p>}
    </div>
  );
}
