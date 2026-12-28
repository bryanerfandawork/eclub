"use client";

import { useEffect, useState } from "react";
import { useActionState } from "@/lib/action-state";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { setTxProof } from "@/app/actions/finance";
import { DriveField } from "@/components/drive-field";
import { DRIVE_FOLDER } from "@/lib/drive";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/app/actions/auth";
import { safeHref } from "@/lib/safe-path";
import { BackLayer } from "@/lib/back-layer";

/** Riwayat: 📎 = buka bukti. Yang boleh mengubah bisa melampirkan / mengganti bukti (upload atau link). */
export function TxProof({ id, url, label, canEdit }: { id: string; url?: string | null; label: string; canEdit: boolean }) {
  const [open, setOpen] = useState(false);
  if (!url && !canEdit) return null;
  if (url && !canEdit)
    return (
      <a href={safeHref(url) ?? undefined} target="_blank" rel="noopener noreferrer nofollow" title="Buka bukti" aria-label="Buka bukti" className="rounded-lg px-2 py-1 text-xs hover:bg-paper">
        📎
      </a>
    );
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={url ? "Lihat / ganti bukti" : "Lampirkan bukti"}
        aria-label={url ? "Lihat bukti" : "Lampirkan bukti"}
        className={`rounded-lg px-2 py-1 text-xs hover:bg-paper ${url ? "" : "opacity-40 grayscale hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-60"}`}
      >
        📎
      </button>
      {open && <TxProofDialog id={id} url={url} label={label} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Lembar lampirkan / ganti bukti. Dipakai tombol 📎 dan menu baris Riwayat di HP. */
export function TxProofDialog({ id, url, label, onClose }: { id: string; url?: string | null; label: string; onClose: () => void }) {
  return createPortal(
    <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center" onClick={onClose}>
      <BackLayer onBack={onClose} />
      <div onClick={(e) => e.stopPropagation()} className="max-h-[92dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-lift sm:rounded-3xl sm:p-6">
        <ProofForm id={id} url={url} label={label} onClose={onClose} />
      </div>
    </div>,
    document.body,
  );
}

function ProofForm({ id, url, label, onClose }: { id: string; url?: string | null; label: string; onClose: () => void }) {
  const [state, action] = useActionState<FormState, FormData>(setTxProof, {});
  useEffect(() => {
    if (state?.message) {
      const t = setTimeout(onClose, 700);
      return () => clearTimeout(t);
    }
  }, [state, onClose]);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-heading">📎 Bukti / nota</h2>
        <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-paper" aria-label="Tutup">
          <X className="h-5 w-5" />
        </button>
      </div>
      <p className="text-sm text-muted">{label}</p>
      <DriveField name="proof_url" defaultValue={url} label={`Keuangan - ${label}`} folder={[DRIVE_FOLDER.keuangan]} placeholder="Tempel link foto nota / bukti transfer" />
      <p className="text-[11px] text-muted">Foto tersimpan di Drive EClub selama 6 bulan dan bisa dibuka tanpa minta akses. Simpan selamanya lewat Keuangan › Backup foto nota.</p>
      {state?.error && <p className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{state.error}</p>}
      {state?.message && <p className="rounded-xl bg-success/10 px-3.5 py-2.5 text-sm font-semibold text-success">{state.message}</p>}
      <SubmitButton className="btn-primary w-full py-3">Simpan bukti</SubmitButton>
    </form>
  );
}
