"use client";

import { safe } from "@/lib/safe-action";
import { useEffect, useState } from "react";
import { useActionState } from "@/lib/action-state";
import Link from "next/link";
import { waktuWib } from "@/lib/format";
import { Loader2, MapPin } from "lucide-react";
import { proveItem } from "@/app/actions/team";
import { geoTag } from "@/lib/work-geo";
import { DriveField, LinkCheckInput } from "@/components/drive-field";
import { SubmitButton } from "@/components/submit-button";
import { DRIVE_FOLDER, checkGoogleLink, driveConfig, googleLinkId } from "@/lib/drive";
import { PROOF_KINDS, driveThumb, proofHref, proofText, type ProofKind } from "@/lib/proof";
import type { FormState } from "@/app/actions/auth";

/** Bukti yang sudah diisi: gambar kecil (foto Drive), link, angka, catatan, atau lokasi. */
export function ProofView({ kind, value, at, small = false }: { kind: string | null | undefined; value: string | null | undefined; at?: string | null; small?: boolean }) {
  if (!value) return null;
  const k = kind && kind in PROOF_KINDS ? PROOF_KINDS[kind as ProofKind] : null;
  const href = proofHref(kind, value);
  const thumb = kind === "foto" ? driveThumb(value) : null;
  const when = at ? waktuWib(at) : null;
  const text = proofText(kind, value);
  return (
    <span className={`mt-1 flex items-start gap-2 rounded-lg bg-success/5 px-2 py-1.5 no-underline ${small ? "text-[11px]" : "text-xs"}`}>
      {thumb && href ? (
        <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumb} alt="Foto bukti" loading="lazy" referrerPolicy="no-referrer" className="h-12 w-12 rounded-md bg-paper object-cover" />
        </a>
      ) : (
        <span className="shrink-0">{k?.icon ?? "📎"}</span>
      )}
      <span className="min-w-0 flex-1 text-ink">
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="block truncate font-semibold text-brand underline">
            {kind === "lokasi" ? `📍 Lihat di peta` : thumb ? "Buka foto" : `Buka ${k?.label.toLowerCase() ?? "bukti"}`}
          </a>
        ) : (
          <span className="block whitespace-pre-line break-words font-semibold">{text.slice(0, 400)}</span>
        )}
        {when && <span className="block text-muted">Bukti {k?.label.toLowerCase() ?? ""} · {when}</span>}
        {href && googleLinkId(href) && <LockedHint url={href} />}
      </span>
    </span>
  );
}

/** Link Google Drive yang masih terkunci: beri tahu yang melihat, supaya pengupload membukanya / upload ulang. */
function LockedHint({ url }: { url: string }) {
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    let live = true;
    driveConfig()
      .then((c) => checkGoogleLink(url, c.apiKey))
      .then((s) => live && setLocked(s === "locked"));
    return () => {
      live = false;
    };
  }, [url]);
  if (!locked) return null;
  return <span className="mt-0.5 block font-semibold text-danger">🔒 Masih terkunci (minta akses). Pengupload perlu mengubah ke &quot;Siapa saja yang memiliki link&quot; atau upload ulang lewat tombol Upload bukti.</span>;
}

/** Isian bukti satu poin. Simpan = poin otomatis tercentang. */
export function ItemProofForm({ ws, task, id, kind, value, wsName, label, taskTitle, starts = false }: { /** Mengisi bukti ini = mulai mengerjakan tugasnya (cek lokasi kerja dulu). */ starts?: boolean; ws: string; task: string; id: string; kind: ProofKind; value?: string | null; wsName: string; label: string; taskTitle?: string }) {
  const [state, action] = useActionState<FormState, FormData>(safe(proveItem), undefined);
  const k = PROOF_KINDS[kind];
  const [loc, setLoc] = useState(kind === "lokasi" ? (value ?? "") : "");
  const [locBusy, setLocBusy] = useState(false);
  const [locErr, setLocErr] = useState("");

  const checkIn = () => {
    if (!navigator.geolocation) return setLocErr("HP / browser ini tidak bisa membaca lokasi.");
    setLocBusy(true);
    setLocErr("");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLoc(`${p.coords.latitude.toFixed(6)},${p.coords.longitude.toFixed(6)} (±${Math.round(p.coords.accuracy)} m)`);
        setLocBusy(false);
      },
      (e) => {
        setLocErr(e.code === 1 ? "Izin lokasi ditolak. Izinkan lokasi untuk EClub di pengaturan browser, lalu coba lagi." : "Lokasi belum terbaca. Pastikan GPS menyala, lalu coba lagi.");
        setLocBusy(false);
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 60_000 },
    );
  };

  if (state?.message) return <p className="mt-1.5 rounded-lg bg-success/10 px-3 py-2 text-xs font-semibold text-success">{state.message}</p>;

  return (
    <form action={action} {...geoTag("ws", ws, starts)} className="mt-2 space-y-2 rounded-xl border border-gold/60 bg-gold-soft/40 p-3">
      <input type="hidden" name="ws" value={ws} />
      <input type="hidden" name="task" value={task} />
      <input type="hidden" name="id" value={id} />
      <p className="text-xs font-bold text-heading">
        {k.icon} Bukti {k.label.toLowerCase()} wajib · <span className="font-normal text-muted">{k.hint}</span>
      </p>
      {k.upload ? (
        <DriveField
          name="value"
          defaultValue={value}
          label={label}
          folder={taskTitle ? [DRIVE_FOLDER.tugas, wsName, taskTitle] : [DRIVE_FOLDER.tugas, wsName]}
          accept={k.accept}
          capture={kind === "foto" ? "environment" : undefined}
          placeholder={`Tempel link ${k.label.toLowerCase()} (Google Drive, dll.)`}
          team
        />
      ) : kind === "link" ? (
        <LinkCheckInput name="value" defaultValue={value ?? ""} />
      ) : kind === "catatan" ? (
        <textarea name="value" rows={3} defaultValue={value ?? ""} required maxLength={2000} placeholder="Tulis laporan singkat, mis. 30 brosur dibagikan di pasar" className="input text-sm" />
      ) : kind === "angka" ? (
        <input name="value" inputMode="decimal" defaultValue={value ?? ""} required maxLength={60} placeholder="mis. 25 orang, atau 1.500.000" className="input text-sm" />
      ) : (
        <>
          <input type="hidden" name="value" value={loc} />
          <button type="button" onClick={checkIn} disabled={locBusy} className="btn-ghost w-full py-2 text-sm disabled:opacity-60">
            {locBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />} {loc ? "Check-in ulang" : "Check-in lokasi sekarang"}
          </button>
          {loc && (
            <a href={proofHref("lokasi", loc) ?? "#"} target="_blank" rel="noopener noreferrer" className="block text-xs font-semibold text-brand underline">
              📍 {loc} · lihat di peta
            </a>
          )}
          {locErr && <p className="rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">{locErr}</p>}
        </>
      )}
      {state?.error && <p className="rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">{state.error}</p>}
      <div className="flex gap-2">
        <SubmitButton className="btn-primary flex-1 py-2 text-sm">✓ Simpan bukti & centang</SubmitButton>
        <Link href={`/tim/${ws}/tugas/${task}#poin-${id}`} scroll={false} className="btn-ghost px-3 py-2 text-sm">
          Batal
        </Link>
      </div>
    </form>
  );
}
