"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ChevronLeft } from "lucide-react";
import { saveFaith } from "@/app/actions/ikhtiar";
import { toast } from "@/components/toast";
import { FAITHS, FAITH_KEYS, type Faith } from "@/lib/ikhtiar";

/**
 * Ditanya sekali sebelum bacaan apa pun tampil, supaya tidak ada yang mendapat bacaan agama lain (Ridha, 27 Des 2026).
 * Dua langkah: agama, lalu mau diingatkan atau tidak. Keduanya disimpan bersama, jadi tidak ada pengingat yang menyala tanpa ditanya.
 */
export function FaithPick({ className = "", onDone }: { className?: string; /** Sesudah tersimpan, untuk halaman yang menyimpan pilihannya di layar. */ onDone?: (f: Faith, notif: boolean) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [faith, setFaith] = useState<Faith | null>(null);
  const save = (notif: boolean) =>
    start(async () => {
      const r = await saveFaith(faith!, notif).catch(() => null);
      if (!r?.ok) return void toast(r?.error ?? "Koneksi terputus. Coba lagi.", "error");
      if (r.notifFailed) toast("Agama tersimpan, tetapi pilihan pengingatnya belum. Atur di Profil, Pilih notifikasi.", "error");
      else toast(`${notif ? "Pengingat menyala 🔔" : "Baik, tanpa pengingat."} Ubah kapan saja di Profil, Pilih notifikasi.`);
      onDone?.(faith!, notif);
      router.refresh();
    });

  if (faith)
    return (
      <div className={className} role="group" aria-label="Pilih pengingat">
        <button type="button" data-no-busy disabled={pending} onClick={() => setFaith(null)} className="-ml-1 mb-1 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-muted">
          <ChevronLeft className="h-4 w-4" /> {FAITHS[faith]}
        </button>
        <b className="block text-heading">Mau diingatkan?</b>
        <ul className="mt-2 space-y-1.5 text-sm text-heading">
          {faith === "islam" && <li>🕌 Waktu sholat, 5 kali sehari</li>}
          <li>🌤️ Ajakan pagi dan sore, bila kamu rutin memakainya</li>
          <li>⏳ Hitungan yang belum selesai</li>
        </ul>
        <div className="mt-4 flex gap-2">
          <button type="button" data-no-busy disabled={pending} onClick={() => save(true)} className="btn-primary flex-1 disabled:opacity-50">
            Ya, ingatkan
          </button>
          <button type="button" data-no-busy disabled={pending} onClick={() => save(false)} className="btn-ghost flex-1 disabled:opacity-50">
            Tidak usah
          </button>
        </div>
        <p className="mt-3 text-xs text-muted">
          Bisa diubah kapan saja di <b>Profil › Pilih notifikasi</b>.
        </p>
      </div>
    );
  return (
    <div className={className} role="group" aria-label="Pilih agama">
      <b className="block text-heading">Bacaan untuk agama apa?</b>
      <p className="mt-0.5 text-sm text-muted">Cukup sekali, supaya isinya cocok untukmu. Bisa diganti kapan saja.</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {FAITH_KEYS.map((f) => (
          <button key={f} type="button" data-no-busy onClick={() => setFaith(f)} className="min-h-12 rounded-2xl border border-line bg-white px-3 py-2.5 text-sm font-semibold text-heading hover:border-brand">
            {FAITHS[f]}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">🔒 Tidak terlihat anggota lain.</p>
    </div>
  );
}
