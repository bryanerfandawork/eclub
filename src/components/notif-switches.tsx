"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveNotif } from "@/app/actions/notif";
import { savePrayOn } from "@/app/actions/ikhtiar";
import { toast } from "@/components/toast";
import { NOTIF_KINDS, type NotifKind } from "@/lib/notif-kinds";

type Row = { key: string; emoji: string; label: string; desc: string; on: boolean; save: (on: boolean) => Promise<{ ok: boolean; error?: string }> };

/** Daftar tombol nyala/mati. Tersimpan begitu ditekan. pray diisi = tombol pengingat sholat ikut tampil paling atas. */
export function NotifSwitches({ kinds, off, pray }: { kinds: NotifKind[]; off: NotifKind[]; pray?: boolean }) {
  const rows: Row[] = [
    ...(pray === undefined ? [] : [{ key: "sholat", emoji: "🕌", label: "Waktu sholat", desc: "5 kali sehari sesuai kota Anda.", on: pray, save: savePrayOn }]),
    ...kinds.map((k) => ({ key: k, ...NOTIF_KINDS[k], on: !off.includes(k), save: (on: boolean) => saveNotif(k, on) })),
  ];
  return (
    <ul className="divide-y divide-line">
      {rows.map((r) => (
        <NotifRow key={`${r.key}${r.on}`} r={r} />
      ))}
    </ul>
  );
}

function NotifRow({ r }: { r: Row }) {
  const router = useRouter();
  const [on, setOn] = useState(r.on);
  const [pending, start] = useTransition();
  const flip = () => {
    const to = !on;
    setOn(to);
    start(async () => {
      const res = await r.save(to).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }));
      if (!res.ok) {
        setOn(!to);
        return void toast(res.error ?? "Belum tersimpan. Coba lagi.", "error");
      }
      toast(`${r.label} ${to ? "dinyalakan 🔔" : "dimatikan."}`);
      router.refresh();
    });
  };
  return (
    <li>
      <button type="button" data-no-busy role="switch" aria-checked={on} disabled={pending} onClick={flip} className="flex w-full items-center gap-3 py-3.5 text-left">
        <span className="text-xl">{r.emoji}</span>
        <span className="min-w-0 flex-1">
          <b className="block text-sm text-heading">{r.label}</b>
          <span className="block text-xs text-muted">{r.desc}</span>
        </span>
        <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-line"}`}>
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
        </span>
      </button>
    </li>
  );
}
