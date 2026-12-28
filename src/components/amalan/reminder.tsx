"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { amalanReminder, type AmalanReminder } from "@/app/actions/amalan";
import { savePrayOn } from "@/app/actions/ikhtiar";
import { saveNotif } from "@/app/actions/notif";
import { toast } from "@/components/toast";
import { BackLayer } from "@/lib/back-layer";

const key = (s: string) => `eclub_amalan_rem_${new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" })}_${s}`;

const KENAL = "eclub_ikhtiar_kenal";
/**
 * Perkenalan 2 kali seminggu: sekali di Senin-Kamis, sekali di Jumat-Minggu (WIB), berjarak paling sedikit 2 hari.
 * Mengembalikan penanda paruh minggu ini, atau null bila jatahnya sudah terpakai di HP ini.
 */
function kenalDue(): string | null {
  const day = Math.floor((Date.now() + 7 * 3600_000) / 86_400_000); // hari WIB sejak 1 Jan 1970 (Kamis)
  const dow = (day + 3) % 7; // 0 = Senin
  const half = `${day - dow}${dow < 4 ? "a" : "b"}`;
  try {
    const [last, at] = (localStorage.getItem(KENAL) ?? "").split("|");
    return last === half || (at && day - Number(at) < 2) ? null : `${half}|${day}`;
  } catch {
    return null;
  }
}

/** Pop-up kecil Ikhtiar Langit (waktu sholat, hitungan yang belum selesai, pagi/sore, perkenalan). Tiap jenis paling banyak sekali sehari. */
export function AmalanReminderPopup() {
  const path = usePathname();
  const [r, setR] = useState<AmalanReminder | null>(null);

  useEffect(() => {
    if (path.startsWith("/amalan")) return;
    const t = setTimeout(async () => {
      if (document.querySelector('[role="dialog"]')) return;
      try {
        const kenal = kenalDue();
        const d = await amalanReminder(!!kenal);
        if (!d.show || !d.key || localStorage.getItem(key(d.key))) return;
        // Perkenalan dihitung begitu tampil, bukan saat ditutup, supaya tidak muncul lagi di halaman berikutnya.
        if (d.kind === "ikhtiar_kenal" && kenal) localStorage.setItem(KENAL, kenal);
        setR(d);
      } catch {}
    }, 3500);
    return () => clearTimeout(t);
  }, [path]);

  if (!r?.show || !r.key || !r.url || path.startsWith("/amalan")) return null;
  const close = () => {
    try { localStorage.setItem(key(r.key!), "1"); } catch {}
    setR(null);
  };
  /** Matikan jenis ini saja, langsung dari pop-up. */
  const off = async () => {
    const kind = r.kind;
    close();
    const res = await (kind === "sholat" ? savePrayOn(false) : saveNotif(kind!, false)).catch(() => null);
    if (res?.ok) toast("Dimatikan. Bisa dinyalakan lagi di Profil, Pilih notifikasi.");
    else toast(res?.error ?? "Koneksi terputus. Coba lagi.", "error");
  };
  return (
    <div className="fixed inset-x-3 bottom-24 z-[55] mx-auto max-w-sm rounded-3xl border border-line bg-white p-4 shadow-2xl print:hidden lg:bottom-6 lg:left-auto lg:right-6 lg:mx-0" role="status" data-popup>
      <BackLayer onBack={close} />
      <button type="button" onClick={close} aria-label="Tutup" className="absolute top-2.5 right-2.5 grid h-8 w-8 place-items-center rounded-full bg-paper text-heading">
        <X className="h-4 w-4" />
      </button>
      <p className="pr-8 text-sm font-bold text-heading">{r.title}</p>
      <p className="mt-1 text-sm text-muted">{r.body}</p>
      <div className="mt-3 flex gap-2">
        <Link href={r.url} onClick={close} className="flex-1 rounded-full bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white">{r.cta}</Link>
        <button type="button" onClick={close} className="rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-heading">Nanti</button>
      </div>
      {r.kind && (
        <button type="button" data-no-busy onClick={off} className="mt-1 w-full py-2 text-center text-xs font-semibold text-muted underline">
          Jangan ingatkan ini lagi
        </button>
      )}
    </div>
  );
}
