"use client";

import { useEffect, useState } from "react";
import { BellRing, Loader2 } from "lucide-react";
import { savePushSubscription, testPushToMe } from "@/app/actions/push";
import { toast } from "@/components/toast";
import { freshSubscription, pushSupported } from "@/lib/push-client";
import { isIos, isStandalone } from "@/lib/browser";

type State = "loading" | "on" | "off" | "denied" | "none";

/**
 * Apakah HP INI bisa menerima notifikasi? Data server hanya tahu akun punya perangkat, belum tentu yang sedang dipegang
 * (bisa laptop atau pasangan lama). Bisa disambungkan ulang dan dicoba langsung di sini.
 */
export function PhoneCheck({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const check = async () => {
      if (!pushSupported() || (isIos() && !isStandalone())) return setState("none");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = Notification.permission === "granted" ? await reg?.pushManager.getSubscription() : null;
      setState(sub ? "on" : "off");
    };
    const run = () => void check().catch(() => setState("none"));
    run();
    const seen = () => document.visibilityState === "visible" && run();
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, []);

  /** Sambungkan (bila perlu), lalu kirim satu notifikasi ke HP ini saja. */
  async function test() {
    if (!publicKey) return toast("Notifikasi belum siap. Coba lagi nanti.", "error");
    setBusy(true);
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState(Notification.permission === "denied" ? "denied" : "off");
      const reg = await navigator.serviceWorker.getRegistration();
      let sub = state === "on" ? await reg?.pushManager.getSubscription() : null;
      const connect = async (s: PushSubscription) => {
        const r = await savePushSubscription(JSON.parse(JSON.stringify(s)), navigator.userAgent);
        return r.ok ? testPushToMe(s.endpoint) : r;
      };
      let r = sub ? await connect(sub) : null;
      // Alamat lama sudah mati: buat yang baru, lalu coba sekali lagi.
      if (!r?.ok) {
        sub = await freshSubscription(publicKey);
        r = await connect(sub);
      }
      if (!r.ok) return toast("Notifikasi belum terkirim. Coba lagi sebentar.", "error");
      setState("on");
      toast("Terkirim. Lihat bagian atas layar HP-mu 🔔");
    } catch {
      toast("HP ini belum bisa disambungkan. Coba lagi sebentar.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return null;
  if (state === "none" || state === "denied")
    return (
      <p className="mt-4 rounded-2xl bg-gold-soft px-4 py-3 text-sm text-heading">
        {state === "denied" ? "Notifikasi EClub sedang diblokir di HP ini, jadi pengingat tidak bisa masuk. " : "Notifikasi belum bisa masuk di browser ini. "}
        <a href="/profile#notifikasi" className="font-semibold text-brand underline">
          Lihat cara membukanya
        </a>
      </p>
    );
  return (
    <div className={`mt-4 rounded-2xl px-4 py-3 ${state === "on" ? "bg-paper" : "bg-gold-soft"}`}>
      <p className="text-sm font-semibold text-heading">{state === "on" ? "HP ini siap menerima notifikasi." : "HP ini belum tersambung, jadi pengingat belum bisa masuk."}</p>
      <button type="button" data-no-busy disabled={busy} onClick={test} className={`${state === "on" ? "btn-ghost" : "btn-primary"} mt-2 w-full`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />} {state === "on" ? "Coba kirim notifikasi" : "Sambungkan HP ini"}
      </button>
      <p className="mt-2 text-xs text-muted">Pengingat masuk walau EClub ditutup. Di sebagian HP Android, matikan penghemat baterai untuk Chrome atau EClub supaya tidak terlambat.</p>
    </div>
  );
}
