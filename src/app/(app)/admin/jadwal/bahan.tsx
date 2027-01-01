"use client";

import { adminSaveDigital, adminUploadDigital } from "@/app/actions/digital";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { useActionState } from "@/lib/action-state";

export type AdminDigital = { id: string; title: string; price: number; file_name: string; file_path: string | null; published: boolean };

function Row({ x }: { x: AdminDigital }) {
  const [state, action] = useActionState(adminSaveDigital, undefined);
  return (
    <li className="py-3">
      <form action={action} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="id" value={x.id} />
        <span className="min-w-[200px] flex-1">
          <b className="block text-heading">{x.title}</b>
          <span className={`text-xs ${x.file_path ? "text-success" : "text-danger"}`}>{x.file_path ? "File sudah ada" : `Belum ada file: ${x.file_name}`}</span>
        </span>
        <input name="price" inputMode="numeric" defaultValue={String(x.price)} aria-label={`Harga ${x.title}`} className="input w-28" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={x.published} /> Dijual</label>
        <SubmitButton className="btn-ghost">Simpan</SubmitButton>
      </form>
      <FormMessage state={state} />
    </li>
  );
}

export function DigitalAdmin({ items }: { items: AdminDigital[] }) {
  const [state, action] = useActionState(adminUploadDigital, undefined);
  return (
    <>
      <form action={action} className="space-y-3">
        <input type="file" name="files" multiple accept=".pdf,.xlsx" className="input" aria-label="File bahan" />
        <p className="text-xs text-muted">Pilih semua file sekaligus. Filenya dicocokkan dari namanya, jadi nama file jangan diubah. Total paling besar 3 MB.</p>
        <SubmitButton className="btn-primary" pendingText="Mengunggah…">Unggah file</SubmitButton>
        <FormMessage state={state} />
      </form>
      <ul className="mt-4 divide-y divide-line border-t border-line">{items.map((x) => <Row key={`${x.id}${x.price}${x.published}`} x={x} />)}</ul>
    </>
  );
}
