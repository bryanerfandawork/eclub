"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { saveFaith } from "@/app/actions/ikhtiar";
import { toast } from "@/components/toast";
import { FAITHS, FAITH_KEYS, type Faith } from "@/lib/ikhtiar";

/** Ditanya sekali sebelum bacaan apa pun tampil, supaya tidak ada yang mendapat bacaan agama lain (Ridha, 27 Des 2026). */
export function FaithPick({ className = "", onPick }: { className?: string; /** Halaman yang menyimpan pilihannya sendiri. */ onPick?: (f: Faith) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const pick = (f: Faith) => {
    if (onPick) return onPick(f);
    start(async () => {
      const r = await saveFaith(f).catch(() => null);
      if (!r?.ok) return void toast(r?.error ?? "Koneksi terputus. Coba lagi.", "error");
      toast(f === "islam" ? "Tersimpan. Pengingat sholat ikut menyala 🔔 Bisa dimatikan di Ikhtiar Langit." : "Tersimpan. Bacaannya sudah disesuaikan.");
      router.refresh();
    });
  };
  return (
    <div className={className} role="group" aria-label="Pilih agama">
      <b className="block text-heading">Bacaan untuk agama apa?</b>
      <p className="mt-0.5 text-sm text-muted">Cukup sekali, supaya isinya cocok untukmu. Bisa diganti kapan saja.</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {FAITH_KEYS.map((f) => (
          <button key={f} type="button" data-no-busy disabled={pending} onClick={() => pick(f)} className="min-h-12 rounded-2xl border border-line bg-white px-3 py-2.5 text-sm font-semibold text-heading hover:border-brand disabled:opacity-60">
            {FAITHS[f]}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">🔒 Tidak terlihat anggota lain.</p>
    </div>
  );
}
