"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ExternalLink, Loader2, Paperclip, UploadCloud, X } from "lucide-react";
import { DRIVE_FOLDER, driveConfig, hasToken, isProofUrl, loadGis, requestToken, uploadToDrive, type DriveConfig } from "@/lib/drive";

/**
 * Kolom bukti: tombol "Upload ke Google Drive" (file masuk ke Drive member sendiri, EClub simpan linknya)
 * + selalu bisa tempel link manual. Nilai dikirim lewat input bernama `name`.
 */
export function DriveField({
  name,
  defaultValue,
  label = "Bukti",
  folder = [DRIVE_FOLDER.lain],
  capture,
  accept = "image/*,application/pdf",
  pendingFile,
  pendingLabel = "Simpan foto nota ini ke Drive",
  placeholder = "Tempel link bukti (Google Drive, foto, postingan)",
  onChange,
  autoOpen = false,
}: {
  name: string;
  defaultValue?: string | null;
  /** Tempat upload, dipakai di nama file Drive, mis. "Keuangan - Nota" atau "Toko Ridha - Upload IG". */
  label?: string;
  /** Folder di dalam "EClub", mis. ["Bukti Tugas", "Toko Ridha"] atau ["Bukti Keuangan"]. */
  folder?: string[];
  /** Langsung buka kamera di HP (foto/video). */
  capture?: "environment" | "user";
  accept?: string;
  /** File yang sudah ada (mis. foto nota yang baru dibaca AI): cukup satu tekan untuk disimpan ke Drive. */
  pendingFile?: File | null;
  pendingLabel?: string;
  placeholder?: string;
  onChange?: (url: string) => void;
  autoOpen?: boolean;
}) {
  const [cfg, setCfg] = useState<DriveConfig | null>(null);
  const [url, setUrlState] = useState(defaultValue ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<"" | "login" | "upload">("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [manual, setManual] = useState(autoOpen || (!!defaultValue && !/drive\.google\.com/.test(defaultValue)));
  const pick = useRef<HTMLInputElement>(null);
  const setUrl = (v: string) => {
    setUrlState(v);
    onChange?.(v);
  };

  useEffect(() => {
    let live = true;
    driveConfig().then((c) => {
      if (!live) return;
      setCfg(c);
      if (c.clientId && c.allowed) loadGis().catch(() => {});
    });
    return () => {
      live = false;
    };
  }, []);

  const canDrive = !!cfg?.clientId && cfg.allowed;

  const upload = async (f: File) => {
    if (!cfg?.clientId) return;
    setErr("");
    setNote("");
    try {
      if (!hasToken()) setBusy("login");
      const t = await requestToken(cfg.clientId);
      setBusy("upload");
      const r = await uploadToDrive(t, f, label, folder);
      setUrl(r.url);
      setFile(null);
      if (!r.shared) setNote("Hanya Anda yang bisa membuka file ini (aturan Drive kantor/sekolah).");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload gagal. Coba lagi.");
    } finally {
      setBusy("");
    }
  };

  // File dipilih: bila sudah pernah izin Google, langsung upload. Bila belum, perlu satu tekan lagi
  // (jendela izin Google hanya boleh dibuka dari tombol yang ditekan).
  const onPick = (f: File | undefined) => {
    if (!f) return;
    if (hasToken()) upload(f);
    else setFile(f);
  };

  const ok = isProofUrl(url);

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={ok ? url.trim() : ""} />
      {ok ? (
        <div className="flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2 text-sm">
          <Check className="h-4 w-4 shrink-0 text-success" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-heading">{/drive\.google\.com/.test(url) ? "Terupload ke Google Drive" : "Link bukti tersimpan"}</span>
            <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1 truncate text-xs font-semibold text-brand underline">
              Buka bukti <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </span>
          <button type="button" onClick={() => setUrl("")} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-white" aria-label="Hapus bukti">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <>
          {canDrive && (
            <div className="flex flex-wrap gap-2">
              {pendingFile && !file && (
                <button type="button" disabled={!!busy} onClick={() => upload(pendingFile)} className="btn-primary flex-1 py-2.5 text-sm disabled:opacity-60">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />} {pendingLabel}
                </button>
              )}
              {file ? (
                <button type="button" disabled={!!busy} onClick={() => upload(file)} className="btn-primary flex-1 py-2.5 text-sm disabled:opacity-60">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />} Upload &quot;{file.name.slice(0, 24) || "foto"}&quot; ke Drive
                </button>
              ) : (
                <button type="button" disabled={!!busy} onClick={() => pick.current?.click()} className={`${pendingFile ? "btn-ghost" : "btn-primary"} flex-1 py-2.5 text-sm disabled:opacity-60`}>
                  {busy && !pendingFile ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />} {pendingFile ? "Pilih file lain" : "Upload ke Google Drive"}
                </button>
              )}
              <input
                ref={pick}
                type="file"
                accept={accept}
                {...(capture ? { capture } : {})}
                className="hidden"
                onChange={(e) => {
                  onPick(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
          )}
          {busy && <p className="text-xs text-muted">{busy === "login" ? "Masuk ke Google… pilih akun Anda lalu izinkan." : "Mengupload ke Drive Anda…"}</p>}
          {file && !busy && <p className="text-xs text-muted">Pertama kali: Google akan minta izin. EClub hanya bisa melihat file yang Anda upload dari sini.</p>}
          {manual || !canDrive ? (
            <input
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={placeholder}
              maxLength={500}
              className="input text-sm"
            />
          ) : (
            <button type="button" onClick={() => setManual(true)} className="flex items-center gap-1 text-xs font-semibold text-brand/80 hover:text-brand">
              <Paperclip className="h-3.5 w-3.5" /> atau tempel link sendiri
            </button>
          )}
          {cfg && !cfg.allowed && cfg.clientId && (
            <p className="text-[11px] text-muted">
              🔒 Upload langsung ke Google Drive khusus member Plus.{" "}
              <Link href="/paket" className="font-semibold text-brand">
                Lihat Plus
              </Link>
              . Tempel link tetap bisa.
            </p>
          )}
          {url && !ok && <p className="text-xs text-danger">Link harus diawali https://</p>}
        </>
      )}
      {note && <p className="text-[11px] text-muted">{note}</p>}
      {err && <p className="rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">{err}</p>}
    </div>
  );
}
