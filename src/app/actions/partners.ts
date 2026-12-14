"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/plans";
import { parsePartners, type Partner } from "@/lib/partners";

/** Admin > Kolaborasi: atur logo mitra di halaman depan. Penyimpanan lewat admin_set_setting (cek admin di database). */

const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };

async function save(list: Partner[]) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_setting", { skey: "landing_partners", svalue: list });
  if (error) throw new Error("Gagal menyimpan: " + error.message);
  revalidatePath("/", "layout");
  revalidatePath("/admin/kolaborasi");
}

async function current() {
  return parsePartners((await getSettings()).landing_partners);
}

async function uploadLogo(file: FormDataEntryValue | null): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Logo harus PNG, JPG, WEBP, atau SVG.");
  if (file.size > 1_000_000) throw new Error("Ukuran logo maksimal 1 MB.");
  const supabase = await createClient();
  const path = `mitra/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from("assets").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error("Gagal mengunggah logo: " + error.message);
  return supabase.storage.from("assets").getPublicUrl(path).data.publicUrl;
}

const cleanUrl = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s.slice(0, 300) : null;
};

export async function adminAddPartner(formData: FormData) {
  if (isDemoMode) return;
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  if (!name) return;
  const logo = await uploadLogo(formData.get("logo"));
  const list = await current();
  list.push({ id: `p${Date.now().toString(36)}`, name, logo, url: cleanUrl(formData.get("url")) });
  await save(list);
}

export async function adminUpdatePartner(formData: FormData) {
  if (isDemoMode) return;
  const id = String(formData.get("id") ?? "");
  const list = await current();
  const p = list.find((x) => x.id === id);
  if (!p) return;
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  if (name) p.name = name;
  p.url = cleanUrl(formData.get("url"));
  const logo = await uploadLogo(formData.get("logo"));
  if (logo) p.logo = logo;
  if (formData.get("remove_logo") === "on") p.logo = null;
  await save(list);
}

export async function adminMovePartner(formData: FormData) {
  if (isDemoMode) return;
  const id = String(formData.get("id") ?? "");
  const dir = formData.get("dir") === "up" ? -1 : 1;
  const list = await current();
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await save(list);
}

export async function adminDeletePartner(formData: FormData) {
  if (isDemoMode) return;
  const id = String(formData.get("id") ?? "");
  await save((await current()).filter((x) => x.id !== id));
}
