"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { uploadShopImage } from "@/app/actions/shop";

/** Perkecil foto di HP dulu (maks 1400px, WEBP) supaya cepat diunggah dan hemat kuota. */
export async function shrink(file: File, max = 1400): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.82));
    return blob ? new File([blob], "foto.webp", { type: "image/webp" }) : file;
  } catch {
    return file;
  }
}

/** Unggah banyak foto (produk). value = daftar URL. */
export function PhotoList({ value, onChange, max = 5 }: { value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setErr(null);
    const out = [...value];
    for (const f of Array.from(files).slice(0, max - value.length)) {
      const fd = new FormData();
      fd.append("file", await shrink(f));
      const r = await uploadShopImage(fd);
      if (r.url) out.push(r.url);
      else setErr(r.error ?? "Gagal mengunggah.");
    }
    onChange(out);
    setBusy(false);
    if (ref.current) ref.current.value = "";
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {value.map((u, i) => (
          <div key={u} className="relative h-20 w-20 overflow-hidden rounded-xl border border-line bg-paper">
            <img src={u} alt="" className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute bottom-0 left-0 right-0 bg-black/50 text-center text-[9px] font-bold text-white">UTAMA</span>}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== u))} className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-black/60 text-white" aria-label="Hapus foto">
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        {value.length < max && (
          <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="grid h-20 w-20 place-items-center rounded-xl border-2 border-dashed border-line text-muted transition hover:border-brand/40 hover:text-brand">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <span className="flex flex-col items-center text-[10px] font-semibold"><ImagePlus className="mb-1 h-5 w-5" />Tambah</span>}
          </button>
        )}
      </div>
      <input ref={ref} type="file" accept="image/*" multiple className="hidden" onChange={(e) => pick(e.target.files)} />
      {err && <p className="mt-1.5 text-xs text-danger">{err}</p>}
    </div>
  );
}

/** Satu gambar (logo / sampul). */
export function SingleImage({ name, value, onChange, shape = "square", hint }: { name: string; value: string; onChange: (v: string) => void; shape?: "square" | "wide"; hint?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function pick(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    setBusy(true);
    setErr(null);
    const fd = new FormData();
    fd.append("file", await shrink(f, shape === "wide" ? 1800 : 600));
    const r = await uploadShopImage(fd);
    if (r.url) onChange(r.url);
    else setErr(r.error ?? "Gagal mengunggah.");
    setBusy(false);
  }
  return (
    <div>
      <input type="hidden" name={name} value={value} />
      <button type="button" onClick={() => ref.current?.click()} className={`relative grid place-items-center overflow-hidden border-2 border-dashed border-line bg-paper text-muted transition hover:border-brand/40 ${shape === "wide" ? "aspect-[3/1] w-full rounded-2xl" : "h-24 w-24 rounded-2xl"}`}>
        {value ? <img src={value} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <span className="flex flex-col items-center gap-1 text-xs font-semibold"><ImagePlus className="h-5 w-5" />{hint ?? "Unggah"}</span>}
        {busy && <span className="absolute inset-0 grid place-items-center bg-white/70"><Loader2 className="h-5 w-5 animate-spin text-brand" /></span>}
      </button>
      {value && <button type="button" onClick={() => onChange("")} className="mt-1 text-xs text-muted hover:text-danger">Hapus</button>}
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files)} />
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
    </div>
  );
}
