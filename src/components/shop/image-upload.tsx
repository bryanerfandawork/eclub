"use client";

import { useRef, useState } from "react";
import { ChevronLeft, Crop, ImagePlus, Loader2, X } from "lucide-react";
import { uploadShopImage } from "@/app/actions/shop";
import { ImageCropper, canvasFile } from "@/components/image-cropper";

/** Perkecil foto di HP dulu (maks 1400px, WEBP) supaya cepat diunggah dan hemat kuota. */
export async function shrink(file: File, max = 1400): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    return (await canvasFile(c, "foto", 0.82)) ?? file;
  } catch {
    return file;
  }
}

/** Bentuk bingkai tiap jenis gambar bisnis. Sama dengan bentuk tampilnya di etalase. */
export const SHAPES = {
  logo: { w: 600, h: 600, title: "Atur logo" },
  cover: { w: 1600, h: 640, title: "Atur foto sampul" },
  product: { w: 1000, h: 1000, title: "Atur foto produk" },
  gallery: { w: 1280, h: 960, title: "Atur foto galeri" },
  post: { w: 1280, h: 720, title: "Atur foto kabar" },
  avatar: { w: 512, h: 512, title: "Atur foto profil" },
} as const;
export type Shape = keyof typeof SHAPES;

/** Foto asli disimpan di samping hasil potongan (nama sama + "-asli"), supaya bisa diatur ulang kapan saja tanpa unggah lagi. */
const originalUrl = (u: string) => u.replace(/\.(webp|jpg|jpeg|png)$/i, "-asli.$1");
async function loadForEdit(u: string): Promise<File | null> {
  for (const x of [originalUrl(u), u]) {
    try {
      const r = await fetch(x, { cache: "no-store" });
      const b = r.ok ? await r.blob() : null;
      if (b && b.type.startsWith("image/")) return new File([b], "foto", { type: b.type });
    } catch {}
  }
  return null;
}

/** Unggah langsung tanpa editor: dipotong rata tengah. Untuk banyak foto sekaligus; zoom tetap bisa diatur sesudahnya lewat edit(). */
export async function uploadCentered(file: File, shape: Shape = "product"): Promise<{ url?: string; error?: string }> {
  const s = SHAPES[shape];
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.max(s.w / bmp.width, s.h / bmp.height);
    const c = document.createElement("canvas");
    c.width = s.w;
    c.height = s.h;
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, s.w, s.h);
    g.drawImage(bmp, (s.w - bmp.width * k) / 2, (s.h - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
    bmp.close();
    const cropped = await canvasFile(c, "foto");
    if (!cropped) return { error: "Foto ini tidak bisa dibaca." };
    const fd = new FormData();
    fd.append("file", cropped);
    const orig = await shrink(file, 1800);
    if (orig.type === cropped.type && orig.size + cropped.size < 2_600_000) fd.append("original", orig);
    return await uploadShopImage(fd);
  } catch {
    return { error: "Foto ini belum terunggah. Cek internet atau pilih foto lain." };
  }
}

type Job = { file: File; index: number; total: number; replace?: string };

/** Pilih foto → atur zoom & posisi → unggah. Dipakai semua kotak gambar di Bisnisku. */
export function useCropUpload(shape: Shape, onUrl: (url: string, replace?: string) => void | Promise<void>, opts: { avatar?: boolean } = {}) {
  const [queue, setQueue] = useState<Job[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const s = SHAPES[shape];
  const job = queue[0];
  const pick = (files: File[]) => {
    setErr(null);
    if (files.length) setQueue(files.map((file, i) => ({ file, index: i + 1, total: files.length })));
  };
  const edit = async (url: string) => {
    setErr(null);
    setLoading(true);
    const file = await loadForEdit(url);
    setLoading(false);
    if (file) setQueue([{ file, index: 1, total: 1, replace: url }]);
    else setErr("Foto belum bisa dibuka. Cek internet Anda, atau unggah ulang fotonya.");
  };
  const dialog = job ? (
    <ImageCropper
      key={`${job.index}-${job.file.name}-${job.file.size}`}
      file={job.file}
      out={{ w: s.w, h: s.h }}
      title={s.title}
      round={shape === "avatar"}
      fit={shape !== "avatar"}
      step={job.total > 1 ? `Foto ${job.index} dari ${job.total}` : undefined}
      onCancel={() => setQueue((q) => q.slice(1))}
      onDone={async (cropped) => {
        const fd = new FormData();
        fd.append("file", cropped);
        const orig = await shrink(job.file, 1800);
        // Asli hanya ikut bila formatnya sama (namanya mengikuti foto hasil potongan) dan cukup ringan.
        if (orig.type === cropped.type && orig.size + cropped.size < 2_600_000) fd.append("original", orig);
        if (opts.avatar) fd.append("kind", "avatar");
        const r = await uploadShopImage(fd).catch(() => ({ error: "Koneksi terputus. Coba lagi." }) as { url?: string; error?: string });
        if (r.url) await onUrl(r.url, job.replace);
        else setErr(r.error ?? "Gagal mengunggah.");
        setQueue((q) => q.slice(1));
      }}
    />
  ) : null;
  return { pick, edit, dialog, busy: !!job || loading, err };
}

const EditButton = ({ onClick, className = "" }: { onClick: () => void; className?: string }) => (
  <button type="button" onClick={onClick} className={`flex items-center gap-1 text-xs font-semibold text-brand ${className}`}><Crop className="h-3.5 w-3.5" /> Atur zoom</button>
);

/** Unggah banyak foto (produk). value = daftar URL. Ketuk foto untuk mengatur ulang zoom-nya. */
export function PhotoList({ value, onChange, max = 5 }: { value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  // Beberapa foto diunggah berurutan: pakai daftar terbaru, bukan daftar saat memilih.
  const latest = useRef(value);
  latest.current = value;
  const { pick, edit, dialog, busy, err } = useCropUpload("product", (url, replace) => {
    latest.current = replace ? latest.current.map((u) => (u === replace ? url : u)) : [...latest.current, url].slice(0, max);
    onChange(latest.current);
  });
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {value.map((u, i) => (
          <div key={u} className="relative h-20 w-20 overflow-hidden rounded-xl border border-line bg-paper">
            <button type="button" onClick={() => edit(u)} aria-label="Atur zoom foto" className="block h-full w-full">
              <img src={u} alt="" className="h-full w-full object-cover" />
              <span className="absolute bottom-0 left-0 right-0 flex items-center justify-center gap-1 bg-black/50 py-0.5 text-[9px] font-bold text-white"><Crop className="h-2.5 w-2.5" />{i === 0 ? "UTAMA" : "ATUR"}</span>
            </button>
            {i > 0 && (
              <button type="button" onClick={() => onChange([...value.slice(0, i - 1), u, value[i - 1], ...value.slice(i + 1)])} className="absolute left-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-black/60 text-white" aria-label="Geser foto ke depan">
                <ChevronLeft className="h-3 w-3" />
              </button>
            )}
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
      {value.length > 0 && <p className="mt-1.5 text-[11px] text-muted">Ketuk foto untuk mengatur zoom dan posisinya.</p>}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          pick(Array.from(e.target.files ?? []).slice(0, max - value.length));
          e.target.value = "";
        }}
      />
      {err && <p className="mt-1.5 text-xs text-danger">{err}</p>}
      {dialog}
    </div>
  );
}

/** Satu gambar (logo / sampul / foto kabar). */
export function SingleImage({ name, value, onChange, shape = "logo", hint }: { name: string; value: string; onChange: (v: string) => void; shape?: Shape; hint?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const { pick, edit, dialog, busy, err } = useCropUpload(shape, (url) => onChange(url));
  const s = SHAPES[shape];
  return (
    <div>
      <input type="hidden" name={name} value={value} />
      <button type="button" onClick={() => ref.current?.click()} style={{ aspectRatio: `${s.w} / ${s.h}` }} className={`relative grid place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-line bg-paper text-muted transition hover:border-brand/40 ${s.w === s.h ? "w-24" : "w-full"}`}>
        {value ? <img src={value} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <span className="flex flex-col items-center gap-1 text-xs font-semibold"><ImagePlus className="h-5 w-5" />{hint ?? "Unggah"}</span>}
        {busy && <span className="absolute inset-0 grid place-items-center bg-white/70"><Loader2 className="h-5 w-5 animate-spin text-brand" /></span>}
      </button>
      {value && (
        <div className={`mt-1.5 flex gap-x-3 gap-y-1 ${s.w === s.h ? "w-24 flex-col" : ""}`}>
          <EditButton onClick={() => edit(value)} />
          <button type="button" onClick={() => onChange("")} className="text-left text-xs text-muted hover:text-danger">Hapus</button>
        </div>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          pick(Array.from(e.target.files ?? []).slice(0, 1));
          e.target.value = "";
        }}
      />
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
      {dialog}
    </div>
  );
}
