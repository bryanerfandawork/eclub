"use client";

import { useRef, useState } from "react";
import { ChevronLeft, Crop, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { saveShopGallery } from "@/app/actions/shop-profile";
import { useCropUpload } from "@/components/shop/image-upload";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { MAX_GALLERY, PHOTO_KINDS, type GalleryPhoto } from "@/lib/shop-profile";

/** Galeri suasana toko. Setiap perubahan langsung tersimpan. */
export function Gallery({ initial }: { initial: GalleryPhoto[] }) {
  const [list, setList] = useState(initial);
  // Daftar terbaru: beberapa foto bisa diunggah berurutan.
  const latest = useRef(initial);
  const ref = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState("depan");
  const [saving, setSaving] = useState(false);
  async function put(next: GalleryPhoto[]) {
    const before = latest.current;
    latest.current = next;
    setList(next);
    setSaving(true);
    const r = await saveShopGallery(next).catch(() => ({ error: "Koneksi terputus. Coba lagi." }));
    setSaving(false);
    if (!r.error) return;
    latest.current = before;
    setList(before);
    toast(r.error, "error");
  }
  const { pick, edit, dialog, busy, err } = useCropUpload("gallery", (url, replace) => put(replace ? latest.current.map((g) => (g.u === replace ? { ...g, u: url } : g)) : [...latest.current, { u: url, k: kind }].slice(0, MAX_GALLERY)));
  return (
    <section className="card p-5 lg:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold text-heading">Galeri toko <span className="text-sm font-normal text-muted">({list.length}/{MAX_GALLERY})</span></h2>
        {saving && <span className="flex items-center gap-1 text-xs text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Menyimpan…</span>}
      </div>
      <p className="mt-0.5 text-sm text-muted">Tampak depan, bagian dalam, tim, dan proses kerja. Setiap foto bisa di-zoom dan dipotong.</p>
      {list.length < MAX_GALLERY && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-paper p-3">
          <label className="text-sm font-semibold text-heading" htmlFor="gkind">Foto tentang</label>
          <select id="gkind" value={kind} onChange={(e) => setKind(e.target.value)} className="input w-auto py-2">{Object.entries(PHOTO_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <button type="button" disabled={busy || saving} onClick={() => ref.current?.click()} className="btn-primary">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Tambah foto</button>
          <input ref={ref} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { pick(Array.from(e.target.files ?? []).slice(0, MAX_GALLERY - list.length)); e.target.value = ""; }} />
        </div>
      )}
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      {list.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {list.map((g, i) => (
            <li key={g.u} className="overflow-hidden rounded-2xl border border-line">
              <button type="button" onClick={() => edit(g.u)} aria-label="Atur zoom foto" className="relative block aspect-[4/3] w-full bg-paper">
                <img src={g.u} alt={PHOTO_KINDS[g.k]} className="h-full w-full object-cover" />
                <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white"><Crop className="h-3 w-3" /> Atur zoom</span>
              </button>
              <div className="flex items-center gap-1 p-1.5">
                <select aria-label="Foto tentang" value={g.k} onChange={(e) => put(list.map((x, k) => (k === i ? { ...x, k: e.target.value } : x)))} className="min-w-0 flex-1 truncate rounded-lg bg-paper px-1.5 py-1 text-xs font-semibold text-heading">{Object.entries(PHOTO_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                {i > 0 && <button type="button" onClick={() => put([...list.slice(0, i - 1), g, list[i - 1], ...list.slice(i + 1)])} aria-label="Geser ke depan" className="p-1.5 text-muted hover:text-heading"><ChevronLeft className="h-4 w-4" /></button>}
                <button type="button" onClick={async () => (await askConfirm("Yakin hapus foto ini dari galeri?")) && put(latest.current.filter((x) => x.u !== g.u))} aria-label="Hapus foto" className="p-1.5 text-muted hover:text-danger"><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {dialog}
    </section>
  );
}
