"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2 } from "lucide-react";
import { setAvatar } from "@/app/actions/shop";
import { useCropUpload } from "./image-upload";

/** Pasang / ganti foto profil untuk kartu member. */
export function AvatarPicker({ has }: { has: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [fail, setFail] = useState<string | null>(null);
  const router = useRouter();
  const { pick, dialog, busy, err } = useCropUpload(
    "avatar",
    async (url) => {
      const s = await setAvatar(url);
      if (s.error) setFail(s.error);
      else router.refresh();
    },
    { avatar: true },
  );
  return (
    <div className="text-center">
      <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="btn-ghost mt-3 w-full">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} {has ? "Ganti foto di kartu" : "Pasang foto di kartu"}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          setFail(null);
          pick(Array.from(e.target.files ?? []).slice(0, 1));
          e.target.value = "";
        }}
      />
      {!has && <p className="mt-1 text-xs text-muted">Foto wajah yang jelas, supaya kasir merchant bisa mencocokkan.</p>}
      {(fail ?? err) && <p className="mt-1 text-xs text-danger">{fail ?? err}</p>}
      {dialog}
    </div>
  );
}
