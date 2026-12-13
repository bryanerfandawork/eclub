import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { adminAddPartner, adminDeletePartner, adminMovePartner, adminUpdatePartner } from "@/app/actions/partners";
import type { Partner } from "@/lib/partners";

/** Admin > Kolaborasi: logo mitra "Telah berkolaborasi bersama" di halaman depan. */
export function PartnersAdmin({ partners }: { partners: Partner[] }) {
  return (
    <section className="card mb-5 p-5 lg:p-6">
      <h2 className="font-bold text-heading">Logo mitra di halaman depan</h2>
      <p className="mt-1 text-sm text-muted">Tampil di bagian &quot;Telah berkolaborasi bersama&quot;, sesuai urutan di bawah. Tanpa logo, nama mitra yang tampil. Logo: PNG/SVG berlatar transparan, maks 1 MB.</p>
      <ul className="mt-4 space-y-3">
        {partners.map((p, i) => (
          <li key={p.id} className="rounded-2xl border border-line p-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid h-12 w-28 shrink-0 place-items-center rounded-xl bg-paper p-1.5">
                {p.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.logo} alt={p.name} className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="text-center text-[10px] font-semibold text-muted">Belum ada logo</span>
                )}
              </span>
              <b className="min-w-0 flex-1 text-sm text-heading">{p.name}</b>
              <form action={adminMovePartner}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="dir" value="up" />
                <button className="btn-ghost px-2 py-1.5" disabled={i === 0} aria-label="Naikkan"><ArrowUp className="h-4 w-4" /></button>
              </form>
              <form action={adminMovePartner}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="dir" value="down" />
                <button className="btn-ghost px-2 py-1.5" disabled={i === partners.length - 1} aria-label="Turunkan"><ArrowDown className="h-4 w-4" /></button>
              </form>
              <form action={adminDeletePartner} data-confirm={`Yakin hapus ${p.name} dari halaman depan?`}>
                <input type="hidden" name="id" value={p.id} />
                <button className="btn-ghost px-2 py-1.5 text-danger" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
              </form>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-brand">Ubah nama / logo / link</summary>
              <form action={adminUpdatePartner} className="mt-2 grid gap-2 sm:grid-cols-2">
                <input type="hidden" name="id" value={p.id} />
                <input name="name" defaultValue={p.name} className="input text-sm" placeholder="Nama mitra" required />
                <input name="url" defaultValue={p.url ?? ""} className="input text-sm" placeholder="Link situs (opsional, https://…)" />
                <input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="text-sm" />
                {p.logo && (
                  <label className="flex items-center gap-2 text-xs text-muted">
                    <input type="checkbox" name="remove_logo" /> Hapus logo
                  </label>
                )}
                <button className="btn-primary text-sm sm:col-span-2">Simpan</button>
              </form>
            </details>
          </li>
        ))}
      </ul>
      <form action={adminAddPartner} className="mt-4 grid gap-2 rounded-2xl bg-paper p-3 sm:grid-cols-2">
        <p className="text-sm font-semibold text-heading sm:col-span-2">Tambah mitra</p>
        <input name="name" className="input text-sm" placeholder="Nama mitra, mis. Bank Indonesia" required />
        <input name="url" className="input text-sm" placeholder="Link situs (opsional, https://…)" />
        <input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="text-sm" />
        <button className="btn-primary text-sm">Tambah</button>
      </form>
    </section>
  );
}
