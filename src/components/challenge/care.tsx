"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { easeChallenge, pauseChallenge, restartChallenge, stopChallenge, type ChallengeResult } from "@/app/actions/challenge";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { templateOf, type Challenge } from "@/lib/challenge";

type C = Omit<Challenge, "logs">;

/**
 * Pilihan saat keadaan berubah: lebih ringan, jeda, mulai lagi, berhenti. Tidak pernah menyalahkan.
 * Ibadah wajib tidak ditawari versi yang dikurangi.
 */
export function CareActions({ c, dark = false, stop = false, onDone }: { c: C; dark?: boolean; stop?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [ease, setEase] = useState(false);
  const [target, setTarget] = useState(String(Math.max(1, Math.round((c.target ?? 2) / 2))));
  const [title, setTitle] = useState("");
  const wajib = templateOf(c.tpl)?.wajib;
  const btn = `rounded-xl px-3 py-2.5 text-sm font-semibold disabled:opacity-60 ${dark ? "bg-white/10 text-white hover:bg-white/15" : "border border-line bg-white text-heading hover:border-gold"}`;
  const run = (f: () => Promise<ChallengeResult>, ok: string, to?: string) =>
    start(async () => {
      const r = await f().catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }) as ChallengeResult);
      if (!r.ok) return toast(r.error ?? "Coba lagi sebentar.", "error");
      toast(ok);
      setEase(false);
      onDone?.();
      if (to) router.push(to);
      router.refresh();
    });
  if (c.status === "paused")
    return (
      <div className="grid gap-2">
        <button type="button" data-no-busy disabled={pending} onClick={() => run(() => pauseChallenge(c.id, false), "Selamat datang kembali. Hitunganmu masih utuh.")} className="btn-primary w-full py-3">
          Lanjutkan tantangan
        </button>
        {stop && (
          <button type="button" data-no-busy disabled={pending} className={btn} onClick={async () => (await askConfirm(`Hentikan "${c.title}"? Riwayatnya tetap tersimpan.`, "Ya, hentikan")) && run(() => stopChallenge(c.id), "Tantangan dihentikan. Riwayat dan evaluasinya tersimpan di sini.")}>
            Hentikan
          </button>
        )}
      </div>
    );
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {!wajib && (
          <button type="button" data-no-busy disabled={pending} className={btn} onClick={() => setEase((e) => !e)}>
            🪶 Buat lebih ringan
          </button>
        )}
        <button type="button" data-no-busy disabled={pending} className={btn} onClick={() => run(() => pauseChallenge(c.id, true), "Dijeda. Lanjutkan kapan pun kamu siap.")}>
          ⏸️ Jeda dulu
        </button>
        <button type="button" data-no-busy disabled={pending} className={btn} onClick={async () => (await askConfirm(`Mulai lagi "${c.title}" dari hari pertama? Perjalanan yang lama tetap tersimpan di riwayat.`, "Ya, mulai lagi")) && run(() => restartChallenge(c.id), "Lembar baru dimulai. Semangat!", stop ? "/tantangan" : undefined)}>
          🔄 Mulai lagi
        </button>
        {stop && (
          <button type="button" data-no-busy disabled={pending} className={btn} onClick={async () => (await askConfirm(`Hentikan "${c.title}"? Riwayatnya tetap tersimpan.`, "Ya, hentikan")) && run(() => stopChallenge(c.id), "Tantangan dihentikan. Riwayat dan evaluasinya tersimpan di sini.")}>
            Hentikan
          </button>
        )}
      </div>
      {ease && (
        <div className={`mt-2 rounded-2xl p-3 text-sm ${dark ? "bg-black/20" : "bg-paper"}`}>
          {c.kind === "number" ? (
            <label className="block">
              <span className="font-semibold">Target baru per hari ({c.unit})</span>
              <input inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^\d]/g, ""))} className="input mt-1 text-heading" />
            </label>
          ) : (
            <label className="block">
              <span className="font-semibold">Langkah yang lebih kecil</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder={`Misalnya: ${c.title} versi 5 menit`} className="input mt-1 text-heading" />
            </label>
          )}
          <button type="button" data-no-busy disabled={pending || (c.kind === "number" ? !Number(target) : !title.trim())} className="btn-gold mt-2 w-full" onClick={() => run(() => easeChallenge(c.id, c.kind === "number" ? { target: Number(target) } : { title }), "Sudah dibuat lebih ringan. Hitungan harimu tetap.")}>
            Simpan, hitungan tetap lanjut
          </button>
        </div>
      )}
    </div>
  );
}
