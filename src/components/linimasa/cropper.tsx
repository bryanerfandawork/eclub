"use client";

import { ImageCropper } from "@/components/image-cropper";

/** Potong foto Linimasa: sampul 1600x700, foto profil 512x512. Editornya sama dengan Bisnisku. */
export function Cropper({ file, kind, onCancel, onDone }: { file: File; kind: "cover" | "avatar"; onCancel: () => void; onDone: (f: File) => Promise<void> }) {
  return <ImageCropper file={file} out={kind === "cover" ? { w: 1600, h: 700 } : { w: 512, h: 512 }} round={kind === "avatar"} title={kind === "cover" ? "Atur sampul" : "Atur foto profil"} okLabel="OK" onCancel={onCancel} onDone={onDone} />;
}
