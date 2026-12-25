"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Lock, Sparkles } from "lucide-react";
import type { AiState } from "./ai-write";

export type PhotoDraft = { name: string; description: string; section: string; type: string | null };

/** Foto diperkecil dulu di HP (768 px) supaya hemat kuota. */
async function small(url: string): Promise<{ image: string; media: string } | null> {
  try {
    const bmp = await createImageBitmap(await (await fetch(url)).blob());
    const k = Math.min(1, 768 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return { image: c.toDataURL("image/jpeg", 0.8), media: "image/jpeg" };
  } catch {
    return null;
  }
}

export async function writeFromPhoto(url: string, note: string, sections: string[]): Promise<PhotoDraft & { error?: string }> {
  const none = { name: "", description: "", section: "", type: null };
  const img = await small(url);
  if (!img) return { ...none, error: "Foto belum bisa dibaca. Cek internet Anda." };
  const r = await fetch("/api/ai/produk", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...img, note, sections }) }).catch(() => null);
  return ((await r?.json().catch(() => null)) as (PhotoDraft & { error?: string }) | null) ?? { ...none, error: "Koneksi terputus. Coba lagi." };
}

/** Tombol "Tulis dari foto" (Pro AI, 1 kredit). Paket lain melihat tombolnya terkunci. Hasil hanya mengisi kotak, belum tersimpan. */
export function PhotoWrite({ ai, photo, note, sections, onDraft }: { ai: AiState; photo?: string; note: string; sections: string[]; onDraft: (d: PhotoDraft) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  if (ai === "off") return null;
  if (ai === "locked") return <Link href="/paket" className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand"><Lock className="h-3.5 w-3.5" /> Tulis nama & deskripsi dari foto · Pro AI</Link>;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
      <button
        type="button"
        disabled={busy || !photo}
        onClick={async () => {
          setBusy(true);
          setMsg(null);
          const d = await writeFromPhoto(photo!, note, sections);
          setBusy(false);
          if (d.error) return setMsg({ t: d.error, bad: true });
          onDraft(d);
          setMsg({ t: "Terisi. Periksa dulu sebelum disimpan." });
        }}
        className="flex min-h-9 items-center gap-1.5 rounded-full bg-gold-soft px-3 font-bold text-brand-deep disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-gold" />} Tulis nama & deskripsi dari foto (1 kredit)
      </button>
      {!photo && <span className="text-muted">Tambahkan foto dulu.</span>}
      {msg && <span className={msg.bad ? "text-danger" : "text-muted"}>{msg.t}</span>}
    </div>
  );
}
