"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, Paperclip, Pencil, Trash2, X } from "lucide-react";
import { deleteTx } from "@/app/actions/finance";
import { safeHref } from "@/lib/safe-path";
import { DeleteTx, EditTx, openQuickAdd, type QuickPreset } from "./quick-add";
import { TxProof, TxProofDialog } from "./tx-proof";
import { BackLayer } from "@/lib/back-layer";

/**
 * Satu baris Riwayat keuangan (Ridha, 21 Des 2026).
 * HP: nama & kantong mendapat ruang penuh (boleh 2 baris). Ubah / bukti / hapus pindah ke menu: ketuk barisnya.
 * Laptop: tombol kecil tetap ada di kanan, dan baris juga bisa diketuk.
 */
export type TxRowProps = {
  id: string;
  emoji: string;
  title: string;
  catLabel: string;
  sub: string;
  detail?: string | null;
  amount: string;
  tone: "in" | "out" | "move";
  dateLabel: string;
  proofUrl?: string | null;
  proofLabel: string;
  canProof: boolean;
  canDelete: boolean;
  edit?: QuickPreset | null;
  /** Alasan singkat bila catatan ini tidak bisa diubah oleh saya. */
  editNote?: string | null;
};

const TONE = { in: "text-success", out: "text-ink", move: "text-muted" };

export function TxRow(p: TxRowProps) {
  const [menu, setMenu] = useState(false);
  const [proof, setProof] = useState(false);
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [menu]);
  const hasMenu = !!p.edit || p.canProof || !!p.proofUrl || p.canDelete;
  return (
    <li className="group flex items-center gap-1">
      <button type="button" onClick={() => setMenu(true)} className="-mx-1 flex min-w-0 flex-1 items-start gap-3 rounded-xl px-1 py-2.5 text-left transition hover:bg-paper/70 active:bg-paper">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-paper text-lg">{p.emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className="line-clamp-2 min-w-0 text-sm leading-snug font-semibold break-words text-heading">{p.title}</span>
            <span className={`shrink-0 pt-px text-sm font-bold whitespace-nowrap ${TONE[p.tone]}`}>{p.amount}</span>
          </span>
          <span className="mt-0.5 flex items-center gap-1 text-xs text-muted">
            <span className="min-w-0 truncate">{p.sub}</span>
            {p.proofUrl && <Paperclip className="h-3 w-3 shrink-0 text-brand" aria-label="Ada bukti" />}
          </span>
          {p.detail && <span className="mt-0.5 line-clamp-2 block text-xs whitespace-pre-line text-muted italic">{p.detail}</span>}
        </span>
      </button>
      {/* Laptop: tombol cepat tetap di kanan. HP: lewat menu (ketuk baris). */}
      <span className="hidden shrink-0 items-center sm:flex">
        <TxProof id={p.id} url={p.proofUrl} label={p.proofLabel} canEdit={p.canProof} />
        {p.edit && <EditTx preset={p.edit} />}
        {p.canDelete && <DeleteTx id={p.id} action={deleteTx} />}
      </span>

      {menu &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center" onClick={() => setMenu(false)}>
            <BackLayer onBack={() => setMenu(false)} />
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md animate-rise rounded-t-3xl bg-white p-5 pb-8 shadow-lift sm:rounded-3xl">
              <div className="flex items-start gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-paper text-2xl">{p.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-base leading-snug font-bold break-words text-heading">{p.title}</p>
                  <p className={`mt-0.5 text-lg font-bold ${TONE[p.tone]}`}>{p.amount}</p>
                </div>
                <button type="button" onClick={() => setMenu(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-paper" aria-label="Tutup">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <dl className="mt-4 space-y-1.5 rounded-2xl bg-paper p-3 text-sm">
                <div className="flex gap-3">
                  <dt className="w-20 shrink-0 text-muted">Kategori</dt>
                  <dd className="min-w-0 font-medium text-heading">{p.catLabel}</dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-20 shrink-0 text-muted">Tanggal</dt>
                  <dd className="min-w-0 font-medium text-heading capitalize">{p.dateLabel}</dd>
                </div>
                {p.sub && (
                  <div className="flex gap-3">
                    <dt className="w-20 shrink-0 text-muted">Kantong</dt>
                    <dd className="min-w-0 font-medium break-words text-heading">{p.sub}</dd>
                  </div>
                )}
                {p.detail && (
                  <div className="flex gap-3">
                    <dt className="w-20 shrink-0 text-muted">Catatan</dt>
                    <dd className="min-w-0 whitespace-pre-line text-heading">{p.detail}</dd>
                  </div>
                )}
              </dl>
              {p.editNote && <p className="mt-3 text-xs text-muted">{p.editNote}</p>}
              {hasMenu ? (
                <div className="mt-4 space-y-2">
                  {p.edit && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenu(false);
                        openQuickAdd(p.edit!);
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl border border-line px-4 py-3 text-left font-semibold text-heading hover:bg-paper"
                    >
                      <Pencil className="h-4 w-4 text-brand" /> <span className="flex-1">Ubah catatan</span> <ChevronRight className="h-4 w-4 text-muted" />
                    </button>
                  )}
                  {p.canProof ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMenu(false);
                        setProof(true);
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl border border-line px-4 py-3 text-left font-semibold text-heading hover:bg-paper"
                    >
                      <Paperclip className="h-4 w-4 text-brand" /> <span className="flex-1">{p.proofUrl ? "Lihat / ganti bukti" : "Lampirkan bukti / foto nota"}</span> <ChevronRight className="h-4 w-4 text-muted" />
                    </button>
                  ) : (
                    p.proofUrl && (
                      <a href={safeHref(p.proofUrl) ?? undefined} target="_blank" rel="noopener noreferrer nofollow" className="flex w-full items-center gap-3 rounded-2xl border border-line px-4 py-3 font-semibold text-heading hover:bg-paper">
                        <Paperclip className="h-4 w-4 text-brand" /> <span className="flex-1">Buka bukti</span> <ChevronRight className="h-4 w-4 text-muted" />
                      </a>
                    )
                  )}
                  {p.canDelete && (
                    <form action={deleteTx} data-confirm="Yakin hapus catatan ini?">
                      <input type="hidden" name="id" value={p.id} />
                      <button className="flex w-full items-center gap-3 rounded-2xl border border-danger/30 px-4 py-3 text-left font-semibold text-danger hover:bg-danger/5">
                        <Trash2 className="h-4 w-4" /> <span className="flex-1">Hapus catatan</span>
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <p className="mt-4 text-center text-xs text-muted">Catatan ini hanya bisa diubah oleh pencatat atau pengelola buku.</p>
              )}
            </div>
          </div>,
          document.body,
        )}
      {proof && <TxProofDialog id={p.id} url={p.proofUrl} label={p.proofLabel} onClose={() => setProof(false)} />}
    </li>
  );
}
