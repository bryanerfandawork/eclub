"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { emailOrder } from "@/lib/email";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { notifyOrderCreated } from "@/lib/whatsapp";
import type { FormState } from "./auth";

const DEMO = { error: "Mode demo: pemesanan belum aktif." };
const NEED_SQL = "Bahan siap pakai butuh SQL 173. Jalankan dulu di Supabase.";
const refresh = () => ["/admin/jadwal", "/bahan", "/learn", "/event", "/nyala-lagi"].forEach((p) => revalidatePath(p));

export async function buyDigital(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const { data, error } = await (await createClient()).rpc("buy_digital", { p_item: String(fd.get("item")) });
  if (error) return { error: error.message };
  await Promise.all([notifyOrderCreated(String(data)), emailOrder(String(data), "created")]);
  redirect(`/pesanan/${data}`);
}

/** Admin: unggah banyak file sekaligus. Dicocokkan dari nama filenya, tambahan seperti " (1)" dari HP diabaikan. */
export async function adminUploadDigital(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { error: "Pilih filenya dulu." };
  const supabase = await createClient();
  const { data: staff } = await supabase.rpc("is_staff");
  if (!staff) return { error: "Hanya untuk admin." };
  const { data: items, error } = await supabase.from("digital_items").select("id, slug, file_name, file_path");
  if (error) return { error: NEED_SQL };
  const key = (s: string) => s.toLowerCase().replace(/\s*\(\d+\)(?=\.\w+$)/, "").replace(/[^a-z0-9.]/g, "");
  const ok: string[] = [], bad: string[] = [];
  for (const f of files) {
    const it = items.find((x) => key(x.file_name) === key(f.name));
    if (!it) { bad.push(f.name); continue; }
    const path = `${it.slug}/${Date.now()}.${it.file_name.split(".").pop()}`;
    const up = await supabase.storage.from("bahan").upload(path, f, { contentType: f.type || "application/octet-stream" });
    const save = up.error ? null : await supabase.from("digital_items").update({ file_path: path }).eq("id", it.id).select("id").maybeSingle();
    if (!save?.data) { bad.push(f.name); continue; }
    if (it.file_path) await supabase.storage.from("bahan").remove([it.file_path]);
    ok.push(f.name);
  }
  refresh();
  if (!ok.length) return { error: `Tidak ada file yang cocok: ${bad.join(", ")}. Nama filenya jangan diubah.` };
  return { message: `${ok.length} file tersimpan ✓${bad.length ? ` Yang belum masuk: ${bad.join(", ")}.` : ""}` };
}

export async function adminSaveDigital(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const price = Number(String(fd.get("price") ?? "").replace(/[^\d]/g, ""));
  if (!(price >= 1000 && price <= 10_000_000)) return { error: "Isi harga minimal Rp1.000." };
  const { data, error } = await (await createClient()).from("digital_items").update({ price, published: fd.get("published") === "on" }).eq("id", String(fd.get("id"))).select("id").maybeSingle();
  if (error || !data) return { error: "Gagal menyimpan." };
  refresh();
  return { message: "Tersimpan ✓" };
}
