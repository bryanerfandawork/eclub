"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getAvatarState } from "@/lib/avatar-server";
import { basicColors, itemOf, parseAvatar, type Gender, type WearSlot } from "@/lib/avatar";
import type { FormState } from "./auth";

const NOT_READY = "Fitur avatar belum aktif. Admin perlu menjalankan SQL 081.";

async function uid() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, id: user?.id ?? null };
}

/** Jenis kelamin member (ditanya sekali untuk member lama). Avatar ikut menyesuaikan bila belum pernah diatur. */
export async function setGender(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  const g = String(formData.get("gender") ?? "");
  if (g !== "L" && g !== "P") return { ok: false, error: "Pilih laki-laki atau perempuan." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { data, error: e1 } = await supabase.from("profiles").select("avatar").eq("id", id).maybeSingle();
  if (e1) return { ok: false, error: NOT_READY };
  const raw = (data?.avatar ?? {}) as Record<string, unknown>;
  // Avatar yang belum pernah diubah mengikuti gender member.
  const avatar = raw.gender ? raw : { ...parseAvatar({}, g as Gender), born_at: (raw.born_at as string | undefined) ?? null };
  const { error } = await supabase.from("profiles").update({ gender: g, avatar }).eq("id", id);
  if (error) return { ok: false, error: NOT_READY };
  revalidatePath("/dashboard");
  revalidatePath("/avatar");
  return { ok: true };
}

/** Simpan tampilan Teman Tumbuh. Akun Gratis: warna kembali ke bawaan (gaya & nama tetap tersimpan). */
export async function saveAvatar(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: perubahan belum bisa disimpan." };
  const st = await getAvatarState();
  if (!st.ready) return { error: NOT_READY };
  const next = parseAvatar(
    {
      gender: formData.get("gender"),
      style: formData.get("style"),
      skin: formData.get("skin"),
      hair: formData.get("hair"),
      outfit: formData.get("outfit"),
      name: formData.get("name"),
      born_at: st.avatar.born_at,
      wear: st.avatar.wear,
    },
    st.gender,
  );
  const saved = st.full ? next : basicColors(next);
  const { supabase, id } = await uid();
  if (!id) return { error: "Sesi berakhir. Silakan masuk lagi." };
  const { error } = await supabase.from("profiles").update({ avatar: saved }).eq("id", id);
  if (error) return { error: "Gagal menyimpan. Coba lagi sebentar lagi." };
  revalidatePath("/dashboard");
  revalidatePath("/avatar");
  return { message: st.full ? `${saved.name} sudah berganti tampilan ✨` : `${saved.name} tersimpan. Ganti warna khusus member Plus.` };
}

/** Momen "lahir": setelah 5 langkah selesai, member menekan Mulai Perjalanan (sekali saja). */
export async function markBorn(name: string): Promise<{ ok: boolean }> {
  if (isDemoMode) return { ok: true };
  const st = await getAvatarState();
  if (!st.ready || st.avatar.born_at) return { ok: true };
  const { supabase, id } = await uid();
  if (!id) return { ok: false };
  const clean = String(name ?? "").replace(/[<>]/g, "").trim().slice(0, 16);
  const { data } = await supabase.from("profiles").select("avatar").eq("id", id).maybeSingle();
  const raw = (data?.avatar ?? {}) as Record<string, unknown>;
  const avatar = { ...parseAvatar(raw, st.gender), ...(clean ? { name: clean } : {}), born_at: new Date().toISOString() };
  const { error } = await supabase.from("profiles").update({ avatar }).eq("id", id);
  revalidatePath("/dashboard");
  return { ok: !error };
}

export type ShopResult = { ok: boolean; error?: string; left?: number };

/** Beli barang Toko Avatar dengan poin (SQL 085, khusus Plus; dicek lagi di database). */
export async function buyAvatarItem(key: string): Promise<ShopResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo: belanja belum bisa disimpan." };
  if (!itemOf(key)) return { ok: false, error: "Barang tidak ditemukan." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { data, error } = await supabase.rpc("avatar_buy", { p_key: key });
  if (error) {
    if (/does not exist|schema cache/i.test(error.message)) return { ok: false, error: "Toko Avatar aktif setelah admin menjalankan SQL 085." };
    return { ok: false, error: error.message.replace(/^.*?:\s*/, "") || "Gagal membeli." };
  }
  // Langsung dipakai setelah dibeli.
  await wearAvatarItem(itemOf(key)!.slot, key);
  revalidatePath("/avatar/toko");
  revalidatePath("/dashboard");
  return { ok: true, left: (data as { left?: number } | null)?.left };
}

/** Pakai / lepas barang. Hanya barang yang sudah dimiliki. key null = lepas. */
export async function wearAvatarItem(slot: WearSlot, key: string | null): Promise<ShopResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  if (!["head", "face", "item"].includes(slot)) return { ok: false, error: "Tempat tidak valid." };
  if (key && itemOf(key)?.slot !== slot) return { ok: false, error: "Barang tidak cocok." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  if (key) {
    const { data } = await supabase.from("avatar_items").select("item_key").eq("user_id", id).eq("item_key", key).maybeSingle();
    if (!data) return { ok: false, error: "Beli barangnya dulu." };
  }
  const { data: p, error: e1 } = await supabase.from("profiles").select("avatar").eq("id", id).maybeSingle();
  if (e1) return { ok: false, error: NOT_READY };
  const raw = (p?.avatar ?? {}) as Record<string, unknown>;
  const wear = { ...((raw.wear as Record<string, string> | undefined) ?? {}) };
  if (key) wear[slot] = key;
  else delete wear[slot];
  const { error } = await supabase.from("profiles").update({ avatar: { ...raw, wear } }).eq("id", id);
  if (error) return { ok: false, error: "Gagal menyimpan." };
  revalidatePath("/avatar/toko");
  revalidatePath("/dashboard");
  revalidatePath("/today");
  return { ok: true };
}
