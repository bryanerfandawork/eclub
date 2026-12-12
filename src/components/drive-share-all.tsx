"use client";

import { useEffect, useState } from "react";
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

  if (!cfg?.clientId) return null;

  const run = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const t = await requestToken(cfg.clientId!);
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
        <FolderOpen className="h-5 w-5 text-brand" /> Bukti di Google Drive
      </h2>
      <p className="text-sm text-muted">Atasan atau tim diminta izin saat membuka bukti Anda? Tekan sekali, semua bukti di folder EClub langsung bisa dilihat (tidak bisa diubah orang lain).</p>
      <button type="button" disabled={busy} onClick={run} className="btn-ghost w-full py-2.5 text-sm disabled:opacity-60">
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Buka akses semua bukti saya
      </button>
      {msg && <p className={`text-xs ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
