"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, ExternalLink, Loader2 } from "lucide-react";
import { savePushSubscription, skipPushStep, testPushToMe } from "@/app/actions/push";
import { addPushDismiss, chromeIntentUrl, clearPushDismiss, isAndroid, isInAppBrowser, isIos, isStandalone, pushDismissCount } from "@/lib/browser";
import { Timeout, freshSubscription, within } from "@/lib/push-client";
import { NotifUnblockGuide } from "@/components/notif-unblock-guide";
import { IosPushGuide } from "@/components/ios-push-guide";

type State = "loading" | "ready" | "ios-install" | "unsupported" | "inapp" | "denied" | "no-popup";

export function EnablePush({ publicKey, next }: { publicKey: string | null; next: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [slow, setSlow] = useState(false);

  const [android, setAndroid] = useState(false);
  const [iosApp, setIosApp] = useState(false);

  useEffect(() => {
    setAndroid(isAndroid());
    const check = () => {
      const ios = isIos();
      const standalone = isStandalone();
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      setIosApp(ios && standalone);
      // iPhone: notifikasi hanya bisa dari ikon di layar utama. iOS lama (di bawah 16.4) juga diarahkan ke panduan (isinya: perbarui iOS).
      if (ios && (!standalone || !supported)) setState("ios-install");
      else if (!supported) setState(isInAppBrowser() ? "inapp" : "unsupported");
      else if (Notification.permission === "denied") setState("denied");
      // Jendela izin sudah 2x ditutup tanpa memilih: jangan minta lagi (Chrome memblokir otomatis di kali ke-3).
      else if (Notification.permission === "default" && pushDismissCount() >= 2) setState("no-popup");
      else setState("ready");
    };
    check();
    // Saat pengguna kembali dari pengaturan Chrome/HP, cek ulang tanpa perlu muat ulang.
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    let status: PermissionStatus | null = null;
    navigator.permissions
      ?.query({ name: "notifications" as PermissionName })
      .then((s) => {
        status = s;
        s.onchange = check;
      })
      .catch(() => {});
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
      if (status) status.onchange = null;
    };
  }, []);

  // Izin HP sudah diberikan sebelumnya: langsung sambungkan, tidak perlu tekan tombol.
  const [auto, setAuto] = useState(false);
  useEffect(() => {
    if (state === "ready" && !auto && Notification.permission === "granted") {
      setAuto(true);
      enable();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, auto]);

  async function enable() {
    setBusy(true);
    setMsg("");
    setSlow(false);
    // Kalau lama tidak ada kabar, tampilkan jalan keluar supaya tidak terkunci di halaman ini.
    const slowTimer = setTimeout(() => setSlow(true), 8000);
    let step: "perm" | "sub" = "perm";
    try {
      const perm = await within(Notification.requestPermission(), 30000);
      if (perm === "denied") return setState("denied");
      if (perm !== "granted") {
        addPushDismiss();
        if (pushDismissCount() >= 2) return setState("no-popup");
        return setMsg("Jendela izin tertutup. Coba sekali lagi dan pilih \"Izinkan\" (Allow).");
      }
      clearPushDismiss();
      if (!publicKey) return setMsg("Server notifikasi belum siap. Coba muat ulang halaman sebentar lagi.");
      step = "sub";
      // Server belum punya langganan akun ini: buat langganan baru (yang lama di browser bisa sudah mati).
      const sub = await freshSubscription(publicKey);
      const r = await within(savePushSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent), 20000);
      if (!r.ok) return setMsg(r.error ?? "Gagal mengaktifkan. Coba lagi.");
      // Notifikasi uji tidak perlu ditunggu.
      testPushToMe().catch(() => {});
      router.replace(next);
      router.refresh();
    } catch (e) {
      if (e instanceof Timeout) {
        setMsg(
          step === "perm"
            ? "Jendela izin belum muncul. Cek ikon lonceng kecil di kolom alamat (atas) lalu pilih \"Izinkan\", atau lanjutkan dulu tanpa notifikasi."
            : "Browser belum berhasil menyambung ke layanan notifikasi. Di laptop Mac, pastikan notifikasi untuk Google Chrome diizinkan (Pengaturan Sistem › Notifikasi › Google Chrome), lalu coba lagi. Atau lanjutkan dulu tanpa notifikasi.",
        );
      } else {
        // Misalnya mode penyamaran (incognito) atau browser tanpa layanan push.
        setState("unsupported");
      }
    } finally {
      clearTimeout(slowTimer);
      setBusy(false);
      setSlow(false);
    }
  }

  const skip = (
    <form action={skipPushStep.bind(null, next)} className="mt-3">
      <button className="btn-ghost w-full py-3">Lanjutkan tanpa notifikasi</button>
      <p className="mt-2 text-center text-xs text-muted">Bisa diaktifkan kapan saja dari menu Profil › Notifikasi HP.</p>
    </form>
  );
  const smallSkip = (
    <form action={skipPushStep.bind(null, next)} className="mt-4 text-center">
      <button className="text-sm font-medium text-muted underline hover:text-brand">Lanjutkan tanpa notifikasi</button>
    </form>
  );
  const openChrome = android && (
    <a href={chromeIntentUrl("/aktifkan-notifikasi")} className="btn-primary mt-4 w-full py-3">
      <ExternalLink className="h-5 w-5" /> Buka di aplikasi Chrome
    </a>
  );

  if (state === "loading") return <div className="card mt-6 h-40 animate-pulse" />;

  if (state === "ios-install")
    return (
      <div className="card mt-6 p-5 lg:p-7">
        <p className="font-bold text-heading">Di iPhone, pasang EClub ke layar utama dulu</p>
        <p className="mt-1 text-sm text-muted">Hanya 1 menit, dan setelah itu EClub terbuka layar penuh seperti aplikasi.</p>
        <IosPushGuide />
        {skip}
      </div>
    );

  if (state === "denied")
    return (
      <div className="card mt-6 p-5 lg:p-7">
        <p className="font-bold text-heading">Notifikasi untuk EClub sedang diblokir</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Tidak apa-apa, ini bisa dibuka dalam satu menit. Ikuti langkah di bawah, atau lanjutkan dulu tanpa notifikasi.
        </p>
        <NotifUnblockGuide />
        <button onClick={() => location.reload()} className="btn-primary mt-5 w-full py-3">
          Sudah saya izinkan, cek lagi
        </button>
        {skip}
      </div>
    );

  if (state === "no-popup")
    return (
      <div className="card mt-6 p-5 lg:p-7">
        <p className="font-bold text-heading">Jendela izin tidak muncul atau tertutup?</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Kalau jendela izin ditutup beberapa kali, Chrome bisa memblokir EClub secara otomatis. Supaya tidak terjadi, izinkan lewat pengaturan berikut.
          Kadang Chrome juga hanya menampilkan ikon lonceng kecil di kolom alamat; ketuk ikon itu lalu pilih <b>Izinkan</b>.
        </p>
        <NotifUnblockGuide />
        <button
          onClick={() => {
            clearPushDismiss();
            setState("ready");
          }}
          className="btn-primary mt-5 w-full py-3"
        >
          Coba sekali lagi
        </button>
        {skip}
      </div>
    );

  if (state === "inapp" || state === "unsupported")
    return (
      <div className="card mt-6 p-5 lg:p-7">
        <p className="font-bold text-heading">{state === "inapp" ? "Anda sedang membuka EClub dari dalam aplikasi lain" : "Browser ini belum bisa menerima notifikasi"}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {state === "inapp"
            ? "Browser di dalam aplikasi (Gmail, WhatsApp, Instagram, dan lainnya) tidak bisa menerima notifikasi. Buka EClub di aplikasi Chrome, lalu aktifkan notifikasi di sana. Jika diminta, masuk dengan email dan kata sandi Anda."
            : "Mode penyamaran (incognito) dan beberapa browser tidak bisa menerima notifikasi. Buka EClub di Chrome biasa (Android atau laptop), atau pasang EClub ke layar utama HP Anda."}
        </p>
        {openChrome}
        {skip}
      </div>
    );

  return (
    <div className="card mt-6 p-5 text-center lg:p-7">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-gold-soft text-brand">
        <Bell className="h-8 w-8" />
      </span>
      {iosApp && <p className="mt-4 font-bold text-heading">Mantap, EClub sudah terpasang di layar utama 🎉</p>}
      <p className={iosApp ? "mt-1 text-sm text-muted" : "mt-4 text-sm text-muted"}>
        {iosApp ? "Tinggal satu ketukan. " : ""}Setelah tombol diklik, pilih <b>Izinkan</b> (Allow) pada jendela yang muncul.
      </p>
      <button onClick={enable} disabled={busy} className="btn-primary mt-5 w-full py-3.5 text-[15px]">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Bell className="h-5 w-5" />} Aktifkan notifikasi
      </button>
      {msg && <p className="mt-3 text-sm text-danger">{msg}</p>}
      {busy && slow && <p className="mt-3 text-sm text-muted">Masih menunggu browser… Kalau jendela izin tidak muncul, cek ikon lonceng di kolom alamat.</p>}
      {(msg || (busy && slow)) && smallSkip}
    </div>
  );
}
