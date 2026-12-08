"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2 } from "lucide-react";
import { setAvatar, uploadShopImage } from "@/app/actions/shop";
import { shrink } from "./image-upload";

/** Pasang / ganti foto profil untuk kartu member. */
export function AvatarPicker({ has }: { has: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  async function pick(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    setBusy(true);
    setErr(null);
    const fd = new FormData();
    fd.append("kind", "avatar");
    fd.append("file", await shrink(f, 500));
    const r = await uploadShopImage(fd);
    const s = r.url ? await setAvatar(r.url) : { error: r.error };
    setBusy(false);
    if (s.error) setErr(s.error);
    else router.refresh();
  }
  return (
    <div className="text-center">
      <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="btn-ghost mt-3 w-full">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} {has ? "Ganti foto di kartu" : "Pasang foto di kartu"}
      </button>
      <input ref={ref} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => pick(e.target.files)} />
      {!has && <p className="mt-1 text-xs text-muted">Foto wajah yang jelas, supaya kasir merchant bisa mencocokkan.</p>}
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
    </div>
  );
}
