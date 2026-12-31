"use client";

import Link from "next/link";
import { CheckCircle2, Factory } from "lucide-react";
import { useActionState } from "@/lib/action-state";
import { finishProductionCard } from "@/app/actions/bisnis-terhubung";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { PROD_STATUS, qtyText, type Production } from "@/lib/biz-connect";

/**
 * Satu kartu produksi: judul, lalu poin nama barang dan jumlahnya, satu tombol selesai.
 * Dipakai Bisnisku, Aktivitas, ruang produksi, dan halaman tugas.
 */
export function ProductionCard({ title, items, wsId, link = true, children }: { title: string; items: Production[]; wsId?: string | null; link?: boolean; /** Tambahan di bawah kartu (HPP, batalkan). */ children?: React.ReactNode }) {
  const [state, action] = useActionState(finishProductionCard, undefined);
  const open = items.filter((p) => p.status !== "done");
  const task = items.find((p) => p.task_id);
  const ws = task?.workspace_id ?? wsId;
  const status = PROD_STATUS[open[0]?.status ?? "done"];
  return (
    <div className="rounded-2xl border border-gold/50 bg-white p-3.5">
      <div className="flex items-start gap-2.5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-soft text-brand"><Factory className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 leading-snug font-bold text-heading">{title}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${status.tone}`}>{status.label}</span>
            {items.length} barang{items.some((p) => p.auto) && " · dari stok menipis"}
          </p>
        </div>
        {link && task && ws && <Link href={`/tim/${ws}/tugas/${task.task_id}`} className="shrink-0 py-1 text-xs font-semibold text-brand">Buka tugas →</Link>}
      </div>

      <form action={action} className="mt-3">
        {ws && <input type="hidden" name="workspace_id" value={ws} />}
        {task?.task_id && <input type="hidden" name="task_id" value={task.task_id} />}
        <ul className="divide-y divide-line border-y border-line">
          {items.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-heading">{p.product_name}</span>
                <span className="block text-xs text-muted">Target {qtyText(p.qty_plan)} {p.unit ?? "pcs"}</span>
              </span>
              {p.status === "done" ? (
                <span className="flex items-center gap-1 text-sm font-bold text-success"><CheckCircle2 className="h-4 w-4" /> {qtyText(p.qty_made)}</span>
              ) : (
                <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
                  jadi
                  <input type="hidden" name="id" value={p.id} />
                  <input name={`qty_${p.id}`} inputMode="decimal" required defaultValue={String(p.qty_plan)} aria-label={`Jumlah jadi ${p.product_name}`} className="input w-20 text-center text-base font-bold" />
                </label>
              )}
            </li>
          ))}
        </ul>
        {open.length > 0 && !state?.message && (
          <>
            <input name="note" maxLength={200} aria-label="Catatan" placeholder="Catatan (boleh kosong), mis. 2 gosong" className="input mt-3" />
            <SubmitButton className="btn-primary mt-2 w-full justify-center py-3"><CheckCircle2 className="h-4 w-4" /> Selesai, masukkan ke stok</SubmitButton>
          </>
        )}
        <div className="mt-2"><FormMessage state={state} /></div>
      </form>
      {children}
    </div>
  );
}
