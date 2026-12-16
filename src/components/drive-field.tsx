"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, Check, ExternalLink, ImageIcon, Loader2, Paperclip, UploadCloud, X } from "lucide-react";
import { DRIVE_FOLDER, checkGoogleLink, driveConfig, driveFileId, googleLinkId, hasToken, isProofUrl, loadGis, requestToken, shareFile, uploadEclub, uploadToDrive, type DriveConfig } from "@/lib/drive";
import { safeHref } from "@/lib/safe-path";

/**
 * Kolom bukti: tombol "Upload bukti". Bila Drive EClub terhubung (SQL 080) file masuk ke Drive EClub dan langsung
 * terbuka untuk siapa saja yang punya link; bila belum, masuk ke Drive member sendiri (cara lama).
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
  team = false,
}: {
  name: string;
  defaultValue?: string | null;
  /** Tempat upload, dipakai di nama file Drive, mis. "Keuangan - Nota" atau "Toko Ridha - Upload IG". */
  label?: string;
  /** Folder di dalam "EClub", mis. ["Bukti Tugas", "Toko Ridha"] atau ["Bukti Keuangan"]. */
  folder?: string[];
  /** Kamera mana yang dibuka tombol "Kamera" (default kamera belakang). Tombol utama selalu membuka galeri/file. */
  capture?: "environment" | "user";
  accept?: string;
  /** File yang sudah ada (mis. foto nota yang baru dibaca AI): cukup satu tekan untuk disimpan ke Drive. */
  pendingFile?: File | null;
  pendingLabel?: string;
  placeholder?: string;
  onChange?: (url: string) => void;
  autoOpen?: boolean;
  /** Bukti tugas Aktivitas: anggota akun gratis yang diundang juga boleh upload. */
  team?: boolean;
}) {
  const [cfg, setCfg] = useState<DriveConfig | null>(null);
  const [url, setUrlState] = useState(defaultValue ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<"" | "login" | "upload">("");
  const [pct, setPct] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  /** File Drive yang aksesnya belum terbuka untuk "siapa pun yang punya link". */
  const [locked, setLocked] = useState(false);
  const [opening, setOpening] = useState(false);
  /** File sudah terupload tapi Google belum membuka aksesnya: link TIDAK disimpan sampai terbuka. */
  const [held, setHeld] = useState<{ id: string; url: string; code?: string } | null>(null);
  const [manual, setManual] = useState(autoOpen || (!!defaultValue && !/drive\.google\.com/.test(defaultValue)));
  const pick = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  /** Foto/video bisa diambil langsung dari kamera; tombol utama tetap membuka galeri / file di HP. */
  const canCamera = /image|video/.test(accept);
  const camAccept = /image/.test(accept) ? "image/*" : "video/*";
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

  const canDrive = !!cfg?.clientId && (cfg.allowed || (team && !!cfg.eclub));

  const upload = async (f: File) => {
    if (!cfg || !(cfg.allowed || (team && cfg.eclub))) return;
    setErr("");
    setNote("");
    // Drive EClub (SQL 080): tanpa login Google, link selalu terbuka untuk siapa saja.
    if (cfg.eclub) {
      setBusy("upload");
      setPct(null);
      try {
        const u = await uploadEclub(f, label, folder, setPct);
        if (u) {
          setHeld(null);
          setUrl(u);
          setFile(null);
          setLocked(false);
          setNote("✓ Tersimpan. Siapa saja yang punya link bisa melihat, tanpa minta akses.");
          return;
        }
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Upload gagal. Coba lagi.");
        return;
      } finally {
        setBusy("");
        setPct(null);
      }
    }
    if (!cfg.clientId) return;
    try {
      if (!hasToken()) setBusy("login");
      const t = await requestToken(cfg.clientId);
      setBusy("upload");
      const r = await uploadToDrive(t, f, label, folder);
      setFile(null);
      if (r.shared) {
        setHeld(null);
        setUrl(r.url);
        setLocked(false);
        setNote("✓ Siapa pun yang punya link bisa melihat bukti ini.");
      } else {
        // Jangan simpan link yang terkunci: atasan nanti diminta "minta akses".
        setHeld({ id: r.id, url: r.url, code: r.code });
        setErr(r.reason ?? "Akses belum terbuka.");
        setManual(true);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload gagal. Coba lagi.");
    } finally {
      setBusy("");
    }
  };

  /** Buka akses lihat untuk siapa pun yang punya link (file yang baru diupload, atau bukti lama yang masih terkunci). */
  const openAccess = async () => {
    const id = held?.id ?? driveFileId(url);
    if (!cfg?.clientId || !id) return;
    setErr("");
    setOpening(true);
    try {
      const t = await requestToken(cfg.clientId);
      const r = await shareFile(t, id);
      if (held) {
        if (r.ok) {
          setUrl(held.url);
          setHeld(null);
          setLocked(false);
          setNote("✓ Sekarang siapa pun yang punya link bisa melihat bukti ini.");
        } else {
          setHeld({ ...held, code: r.code });
          setErr(r.reason ?? "Akses belum terbuka.");
        }
        return;
      }
      setLocked(!r.ok);
      setNote(r.ok ? "✓ Sekarang siapa pun yang punya link bisa melihat bukti ini." : (r.reason ?? "Akses belum terbuka."));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal membuka akses. Coba lagi.");
    } finally {
      setOpening(false);
    }
  };

  // File dipilih: bila sudah pernah izin Google, langsung upload. Bila belum, perlu satu tekan lagi
  // (jendela izin Google hanya boleh dibuka dari tombol yang ditekan).
  const onPick = (f: File | undefined) => {
    if (!f) return;
    if (cfg?.eclub || hasToken()) upload(f);
    else setFile(f);
  };

  const ok = isProofUrl(url);
  // Link Google Drive yang ditempel sendiri: cek dulu bisa dibuka siapa saja.
  const [linkState, setLinkState] = useState<"" | "checking" | "ok" | "locked">("");
  const fresh = url.trim() !== (defaultValue ?? "").trim();
  useEffect(() => {
    if (!ok || !googleLinkId(url) || !cfg?.apiKey) {
      setLinkState("");
      return;
    }
    setLinkState("checking");
    let live = true;
    const t = setTimeout(() => {
      checkGoogleLink(url, cfg.apiKey).then((s) => live && setLinkState(s === "unknown" ? "" : s));
    }, 500);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [url, ok, cfg?.apiKey]);
  const blocked = fresh && (linkState === "locked" || linkState === "checking");

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={ok && !blocked ? url.trim() : ""} />
      {ok ? (
        <div className="flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2 text-sm">
          <Check className="h-4 w-4 shrink-0 text-success" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-heading">{/drive\.google\.com/.test(url) ? "Bukti terupload" : "Link bukti tersimpan"}</span>
            <a href={safeHref(url) ?? undefined} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1 truncate text-xs font-semibold text-brand underline">
              Buka bukti <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </span>
          <button type="button" onClick={() => { setUrl(""); setLocked(false); setNote(""); setHeld(null); }} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-white" aria-label="Hapus bukti">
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
              ) : canCamera && !pendingFile ? (
                <>
                  <button type="button" disabled={!!busy} onClick={() => cam.current?.click()} className="btn-primary flex-1 py-2.5 text-sm disabled:opacity-60">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} Kamera
                  </button>
                  <button type="button" disabled={!!busy} onClick={() => pick.current?.click()} className="btn-ghost flex-1 py-2.5 text-sm disabled:opacity-60">
                    <ImageIcon className="h-4 w-4" /> Galeri / file
                  </button>
                </>
              ) : (
                <button type="button" disabled={!!busy} onClick={() => pick.current?.click()} className={`${pendingFile ? "btn-ghost" : "btn-primary"} flex-1 py-2.5 text-sm disabled:opacity-60`}>
                  {busy && !pendingFile ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />} {pendingFile ? "Pilih file lain" : cfg?.eclub ? "Upload bukti" : "Upload ke Google Drive"}
                </button>
              )}
              {/* Tanpa atribut capture: HP menawarkan galeri, file, dan (di banyak HP) kamera juga. */}
              <input
                ref={pick}
                type="file"
                accept={accept}
                className="hidden"
                onChange={(e) => {
                  onPick(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {canCamera && (
                <input
                  ref={cam}
                  type="file"
                  accept={camAccept}
                  capture={capture ?? "environment"}
                  className="hidden"
                  onChange={(e) => {
                    onPick(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              )}
            </div>
          )}
          {busy && <p className="text-xs text-muted">{busy === "login" ? "Masuk ke Google… pilih akun Anda lalu izinkan." : cfg?.eclub ? `Mengupload bukti…${pct !== null ? ` ${pct}%` : ""}` : "Mengupload ke Drive Anda…"}</p>}
          {file && !busy && !cfg?.eclub && <p className="text-xs text-muted">Pertama kali: Google akan minta izin. EClub hanya bisa melihat file yang Anda upload dari sini.</p>}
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
          {cfg && !canDrive && !cfg.allowed && cfg.clientId && (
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
      {ok && canDrive && driveFileId(url) && /drive\.google\.com/.test(url) && (locked || (!note && !cfg?.eclub)) && (
        <button type="button" disabled={opening} onClick={openAccess} className={`flex items-center gap-1 text-xs font-semibold ${locked ? "text-danger" : "text-brand/80 hover:text-brand"} disabled:opacity-60`}>
          {opening && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {locked ? "🔒 Bukti masih terkunci. Tekan untuk buka akses" : "Orang lain diminta izin saat membuka? Tekan untuk buka akses"}
        </button>
      )}
      {ok && linkState === "locked" && (
        <div className="rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">
          <p className="font-bold">🔒 Link ini masih terkunci: atasan akan diminta &quot;Minta akses&quot;.{fresh ? " Belum disimpan." : ""}</p>
          <p className="mt-1 text-muted">
            Buka file di Google Drive › Bagikan › Akses umum: ubah ke <b>&quot;Siapa saja yang memiliki link&quot;</b> › Selesai. Lalu tempel lagi linknya{canDrive ? ", atau lebih mudah: tekan Upload bukti" : ""}.
          </p>
          <button type="button" onClick={() => { const v = url; setUrlState(""); setTimeout(() => setUrlState(v), 0); }} className="mt-1 font-bold underline">
            Sudah saya ubah, cek lagi
          </button>
        </div>
      )}
      {ok && linkState === "checking" && fresh && <p className="text-[11px] text-muted">Mengecek link bisa dibuka…</p>}
      {note && <p className={`text-[11px] ${locked ? "text-danger" : "text-muted"}`}>{note}</p>}
      {err && (
        <div className="space-y-1.5 rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">
          <p>{held ? <b>🔒 Bukti belum disimpan: file di Drive Anda masih terkunci.</b> : null} {err}</p>
          {held && (
            <>
              <button type="button" disabled={opening} onClick={openAccess} className="btn-ghost w-full py-2 text-xs disabled:opacity-60">
                {opening && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Coba buka akses lagi
              </button>
              <p className="text-muted">
                Masih gagal? Buka file di Google Drive, tekan Bagikan, lalu ubah ke &quot;Siapa saja yang memiliki link&quot;, salin linknya dan tempel di bawah. Atau upload ulang memakai akun Gmail pribadi.
                {held.code && <span className="block opacity-70">Kode Google: {held.code}</span>}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Kolom link biasa (bukti jenis "Link"): bila link Google Drive/Docs masih terkunci,
 * tidak bisa disimpan dan muncul cara membukanya.
 */
export function LinkCheckInput({ name, defaultValue }: { name: string; defaultValue?: string }) {
  const [v, setV] = useState(defaultValue ?? "");
  const [key, setKey] = useState<string | null>(null);
  const [state, setState] = useState<"" | "checking" | "ok" | "locked">("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    driveConfig().then((c) => setKey(c.apiKey ?? null));
  }, []);
  useEffect(() => {
    if (!isProofUrl(v) || !googleLinkId(v) || !key) {
      setState("");
      return;
    }
    setState("checking");
    let live = true;
    const t = setTimeout(() => checkGoogleLink(v, key).then((s) => live && setState(s === "unknown" ? "" : s)), 500);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [v, key, tick]);
  const blocked = state === "locked" || state === "checking";
  return (
    <div className="space-y-1.5">
      <input type="url" inputMode="url" value={v} onChange={(e) => setV(e.target.value)} required maxLength={500} placeholder="https://…" className="input text-sm" />
      <input type="hidden" name={name} value={blocked ? "" : v.trim()} />
      {state === "checking" && <p className="text-[11px] text-muted">Mengecek link bisa dibuka…</p>}
      {state === "locked" && (
        <div className="rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">
          <p className="font-bold">🔒 Link ini masih terkunci: atasan akan diminta &quot;Minta akses&quot;. Belum bisa disimpan.</p>
          <p className="mt-1 text-muted">Buka di Google Drive › Bagikan › Akses umum: ubah ke <b>&quot;Siapa saja yang memiliki link&quot;</b> › Selesai.</p>
          <button type="button" onClick={() => setTick((n) => n + 1)} className="mt-1 font-bold underline">
            Sudah saya ubah, cek lagi
          </button>
        </div>
      )}
    </div>
  );
}
