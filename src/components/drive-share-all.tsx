"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FolderOpen, Loader2 } from "lucide-react";
import { driveConfig, loadGis, requestToken, sharedRoot, type DriveConfig } from "@/lib/drive";

/**
 * Profil: "Buka akses semua bukti saya". Membuka folder EClub di Drive member untuk "siapa pun yang punya link",
 * jadi semua bukti lama (yang dulu masih terkunci) bisa dilihat atasan/tim tanpa minta izin.
 */
export function DriveShareAll() {
  const [cfg, setCfg] = useState<DriveConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    driveConfig().then((c) => {
      setCfg(c);
      if (c.clientId) loadGis().catch(() => {});
    });
  }, []);


  const run = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const t = await requestToken(cfg!.clientId!);
      const r = await sharedRoot(t, true);
      setMsg(r.ok ? { ok: true, text: "✓ Selesai. Semua bukti di folder EClub sekarang bisa dilihat siapa pun yang punya link." } : { ok: false, text: r.reason ?? "Gagal. Coba lagi." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Gagal. Coba lagi." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="bukti-drive" className="card mt-5 scroll-mt-24 space-y-2 p-5 lg:p-7">
      <h2 className="flex items-center gap-2 font-bold text-heading">
        <FolderOpen className="h-5 w-5 text-brand" /> Bukti & backup
      </h2>
      <p className="text-sm text-muted">Bukti yang Anda upload tersimpan di Drive EClub dan bisa dibuka atasan tanpa minta akses. Bukti tugas dihapus 30 hari setelah diarsip, nota keuangan 6 bulan setelah dicatat. Simpan salinannya ke Google Drive Anda kapan saja.</p>
      <Link href="/bukti" className="btn-primary w-full py-2.5 text-sm">
        Buka Bukti & Backup
      </Link>
      {cfg?.clientId && (
        <details className="pt-1 text-xs text-muted">
          <summary className="cursor-pointer font-semibold text-heading">Bukti lama (sebelum 13 Des) masih minta akses?</summary>
          <p className="mt-1">Bukti lama ada di Google Drive Anda sendiri. Tekan sekali untuk membuka aksesnya.</p>
          <button type="button" disabled={busy} onClick={run} className="btn-ghost mt-2 w-full py-2 text-xs disabled:opacity-60">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Buka akses semua bukti lama saya
          </button>
          {msg && <p className={`mt-1 ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
          {msg && !msg.ok && <p className="mt-1">Cara manual: buka Google Drive, tekan ⋮ di folder &quot;EClub&quot;, pilih Bagikan, lalu ubah Akses umum ke &quot;Siapa saja yang memiliki link&quot;.</p>}
        </details>
      )}
    </div>
  );
}
