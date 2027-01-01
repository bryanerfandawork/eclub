"use client";

import { useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, X } from "lucide-react";
import { saveDreamPhoto, saveScene } from "@/app/actions/dream-visual";
import { ImageCropper, canvasFile } from "@/components/image-cropper";
import { Info } from "@/components/info";
import { toast } from "@/components/toast";
import { BackLayer } from "@/lib/back-layer";
import { SCENES, SCENE_KEYS, sceneOf, type SceneKey } from "@/lib/dream-scene";
import type { Pictured } from "./dream-picture";
import { DreamScene } from "./scene";

const OUT = { w: 800, h: 460 };
const LIMIT = 62_000;

/** Kecilkan sampai sekitar 60 KB: kualitas dulu, lalu ukurannya. Semua terjadi di HP, jadi yang dikirim sudah ringan. */
async function light(f: File): Promise<File | null> {
  const img = await createImageBitmap(f);
  for (const k of [1, 0.8, 0.62]) {
    const c = document.createElement("canvas");
    c.width = Math.round(OUT.w * k);
    c.height = Math.round(OUT.h * k);
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.78, 0.66, 0.54, 0.42]) {
      const r = await canvasFile(c, "mimpi", q);
      if (r && r.size <= LIMIT) return r;
    }
  }
  return null;
}

/** Ganti gambar mimpi: animasi bawaan atau foto sendiri. */
export function PicturePicker({ d, photo, className, children }: { d: Pictured; photo?: number | null; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState<File | null>(null);
  const [busy, go] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const now = photo ? null : sceneOf(d);
  const done = (r: { ok?: true; error?: string }, text: string) => {
    if (!r.ok) return toast(r.error ?? "Belum tersimpan. Coba lagi sebentar.", "error");
    toast(text);
    setRaw(null);
    setOpen(false);
    router.refresh();
  };
  const pick = (s: SceneKey) => go(async () => done(await saveScene(d.id, s).catch(() => ({ error: "Tidak ada sambungan. Coba lagi." })), "Gambar mimpi diganti ✓"));
  return (
    <>
      <button type="button" data-no-busy className={className} onClick={() => setOpen(true)} aria-label="Ganti gambar mimpi">{children}</button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/50 sm:items-center print:hidden" onClick={(e) => e.target === e.currentTarget && !busy && setOpen(false)}>
            <BackLayer onBack={() => !busy && setOpen(false)} />
            <div role="dialog" aria-modal="true" aria-label="Gambar mimpi" className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-card p-5 pb-8 sm:rounded-3xl">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-heading">Gambar mimpi<Info title="Gambar mimpi">Gambarnya makin jelas dan makin hidup setiap kali Anda mengerjakan langkah atau menyisihkan uang untuk mimpi ini. Foto dikecilkan di HP Anda dulu, hanya Anda yang bisa melihatnya, dan ikut tersimpan saat Backup.</Info></h3>
                <button type="button" data-no-busy onClick={() => setOpen(false)} aria-label="Tutup" className="grid h-10 w-10 place-items-center rounded-full hover:bg-paper"><X className="h-5 w-5" /></button>
              </div>
              <button type="button" data-no-busy disabled={busy} onClick={() => input.current?.click()} className="btn-primary mt-3 w-full py-3"><ImagePlus className="h-4 w-4" /> {photo ? "Ganti foto" : "Pakai foto sendiri"}</button>
              <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => { setRaw(e.target.files?.[0] ?? null); e.target.value = ""; }} />
              <p className="mt-5 text-sm font-semibold text-heading">Atau pilih gambar bergerak</p>
              <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {SCENE_KEYS.map((s) => (
                  <button key={s} type="button" data-no-busy disabled={busy} aria-pressed={now === s} onClick={() => pick(s)} className={`overflow-hidden rounded-2xl border-2 text-left ${now === s ? "border-brand" : "border-transparent"}`}>
                    <DreamScene scene={s} glow={75} still className="block h-20 w-full" />
                    <span className="block bg-paper px-2.5 py-1.5 text-xs font-semibold text-heading">{SCENES[s]}</span>
                  </button>
                ))}
              </div>
              {busy && !raw && <p className="mt-3 flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan…</p>}
            </div>
          </div>,
          document.body,
        )}
      {raw && (
        <ImageCropper
          file={raw}
          out={OUT}
          title="Atur foto mimpi"
          onCancel={() => setRaw(null)}
          onDone={async (f) => {
            const small = await light(f).catch(() => null);
            if (!small) return toast("Foto ini tidak bisa dikecilkan. Pilih foto lain.", "error");
            const form = new FormData();
            form.set("dream_id", d.id);
            form.set("photo", small);
            done(await saveDreamPhoto(form).catch(() => ({ error: "Tidak ada sambungan. Coba lagi." })), "Foto mimpi terpasang ✓");
          }}
        />
      )}
    </>
  );
}
