"use server";

import { revalidatePath } from "next/cache";
import { isScene } from "@/lib/dream-scene";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

type Result = { ok?: true; error?: string };
const DEMO: Result = { error: "Mode demo: belum bisa disimpan." };
const GAGAL: Result = { error: "Belum tersimpan. Coba lagi sebentar." };
const UUID = /^[0-9a-f-]{36}$/i;
/** Hasil perkecilan di HP sekitar 60 KB. Lebih dari ini ditolak. */
const MAX = 80_000;
const why = (m: string): Result => (/FOTO_PENUH/.test(m) ? { error: "Foto mimpi sudah 30. Hapus salah satu dulu." } : /schema cache|does not exist/i.test(m) ? { error: "Gambar mimpi aktif setelah admin menjalankan SQL 179." } : GAGAL);
const refresh = (id: string) => {
  for (const p of ["/today", "/dashboard", "/goals", `/goals/${id}`]) revalidatePath(p);
};

/** Pilih animasi. Foto yang pernah dipasang dilepas, supaya yang dipilih langsung tampil. null = pilihan otomatis. */
export async function saveScene(id: string, scene: string | null): Promise<Result> {
  if (isDemoMode) return DEMO;
  if (!UUID.test(id) || (scene !== null && !isScene(scene))) return GAGAL;
  const db = await createClient();
  const { data, error } = await db.from("dreams").update({ scene }).eq("id", id).select("id").maybeSingle();
  if (error || !data) return error ? why(error.message) : GAGAL;
  const { error: e2 } = await db.from("dream_photos").delete().eq("dream_id", id);
  if (e2) return why(e2.message);
  refresh(id);
  return { ok: true };
}

/** Pasang foto sendiri. Foto lama tertimpa, jadi satu mimpi selalu satu foto. */
export async function saveDreamPhoto(f: FormData): Promise<Result> {
  if (isDemoMode) return DEMO;
  const id = String(f.get("dream_id") ?? "");
  const file = f.get("photo");
  if (!UUID.test(id) || !(file instanceof File)) return GAGAL;
  if (file.size > MAX) return { error: "Fotonya masih terlalu besar. Coba foto lain." };
  const b = Buffer.from(await file.arrayBuffer());
  // Jenisnya dibaca dari isi berkas, bukan dari nama atau label kiriman.
  const mime = b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP" ? "image/webp" : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "image/jpeg" : null;
  if (!mime) return { error: "Foto ini tidak bisa dipakai. Pilih foto JPG atau PNG lain." };
  const db = await createClient();
  const { error } = await db.from("dream_photos").upsert({ dream_id: id, mime, data: b.toString("base64"), updated_at: new Date().toISOString() }, { onConflict: "dream_id" });
  if (error) return why(error.message);
  refresh(id);
  return { ok: true };
}
