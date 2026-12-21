"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getAvatarState } from "@/lib/avatar-server";
import { SETS, WEAR_SLOTS, UNLOCK_KEYS, canUse, itemOf, keysOf, parseAvatar, unlockKey, type Gender, type UnlockField, type WearSlot } from "@/lib/avatar";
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
  // Gaya & warna yang belum dibuka (poin) tidak bisa disimpan; yang sudah tersimpan sebelumnya tetap boleh.
  const owned = new Set(st.owned);
  const savedKeys = keysOf(st.avatar);
  const locked = (["style", "skin", "hair", "outfit"] as UnlockField[]).find((f) => !canUse(unlockKey(f, next[f], next.style), owned, savedKeys));
  if (locked) return { error: "Ada pilihan yang masih terkunci. Buka dulu dengan poin (tombol gembok), lalu simpan." };
  const saved = next;
  const { supabase, id } = await uid();
  if (!id) return { error: "Sesi berakhir. Silakan masuk lagi." };
  const { error } = await supabase.from("profiles").update({ avatar: saved }).eq("id", id);
  if (error) return { error: "Gagal menyimpan. Coba lagi sebentar lagi." };
  revalidatePath("/dashboard");
  revalidatePath("/avatar");
  return { message: st.full ? `${saved.name} sudah berganti tampilan ✨` : `${saved.name} tersimpan. Ganti warna khusus member Plus.` };
}

/** Momen "lahir": setelah setup awal selesai, member menekan Mulai Perjalanan (sekali saja). */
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

/** Tukar poin dengan barang Toko Avatar (SQL 085, khusus Plus; dicek lagi di database). */
export async function buyAvatarItem(key: string): Promise<ShopResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo: belanja belum bisa disimpan." };
  if (!itemOf(key)) return { ok: false, error: "Barang tidak ditemukan." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { data, error } = await supabase.rpc("avatar_buy", { p_key: key });
  if (error) {
    if (/does not exist|schema cache/i.test(error.message)) return { ok: false, error: "Toko Avatar aktif setelah admin menjalankan SQL 085." };
    return { ok: false, error: error.message.replace(/^.*?:\s*/, "") || "Gagal menukar." };
  }
  // Langsung dipakai setelah dibeli (gerakan tidak dipakai, tombolnya muncul di Taman Tumbuh).
  const slot = itemOf(key)!.slot;
  if (slot !== "move") await wearAvatarItem(slot, key);
  revalidatePath("/avatar/toko");
  revalidatePath("/dashboard");
  return { ok: true, left: (data as { left?: number } | null)?.left };
}

/** Pakai / lepas barang. Hanya barang yang sudah dimiliki. key null = lepas. */
export async function wearAvatarItem(slot: WearSlot, key: string | null): Promise<ShopResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  if (!WEAR_SLOTS.includes(slot)) return { ok: false, error: "Tempat tidak valid." };
  if (key && itemOf(key)?.slot !== slot) return { ok: false, error: "Barang tidak cocok." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  if (key) {
    const full = await supabase.from("avatar_items").select("item_key, active").eq("user_id", id).eq("item_key", key).maybeSingle();
    const row = full.error ? (await supabase.from("avatar_items").select("item_key").eq("user_id", id).eq("item_key", key).maybeSingle()).data : full.data;
    if (!row || (row as { active?: boolean }).active === false) return { ok: false, error: "Barang ini belum/tidak lagi milik Anda." };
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

/** Buka gaya rambut/hijab atau warna dengan poin (semua paket, SQL 087). */
export async function buyUnlock(key: string): Promise<ShopResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo: belum bisa disimpan." };
  if (!UNLOCK_KEYS.includes(key)) return { ok: false, error: "Pilihan tidak ditemukan." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { data, error } = await supabase.rpc("avatar_buy", { p_key: key });
  if (error) {
    if (/does not exist|schema cache|tidak ditemukan/i.test(error.message)) return { ok: false, error: "Buka gaya aktif setelah admin menjalankan SQL 087." };
    return { ok: false, error: error.message.replace(/^.*?:\s*/, "") || "Gagal membuka." };
  }
  revalidatePath("/avatar");
  return { ok: true, left: (data as { left?: number } | null)?.left };
}

const rpcError = (e: { message: string }, sql: string) => (/does not exist|schema cache/i.test(e.message) ? `Fitur ini aktif setelah admin menjalankan SQL ${sql}.` : e.message.replace(/^.*?:\s*/, "") || "Gagal.");

/** Kirim barang koleksi ke username (Plus). Penerima menekan Terima dulu (SQL 088). */
export async function sendGift(key: string, username: string, note: string): Promise<ShopResult & { to?: string }> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  if (!itemOf(key)) return { ok: false, error: "Barang tidak ditemukan." };
  const u = username.trim().replace(/^@/, "");
  if (!/^[A-Za-z0-9_.]{2,40}$/.test(u)) return { ok: false, error: "Tulis username teman Anda (tanpa spasi)." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { data, error } = await supabase.rpc("gift_send", { p_key: key, p_username: u, p_note: note.slice(0, 120) || null });
  if (error) return { ok: false, error: rpcError(error, "088") };
  revalidatePath("/avatar/toko");
  return { ok: true, to: (data as { to?: string } | null)?.to };
}

/** Terima / tolak hadiah (penerima), atau batalkan kiriman (pengirim, accept = false). */
export async function answerGift(giftId: string, accept: boolean): Promise<ShopResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  if (!/^[0-9a-f-]{36}$/i.test(giftId)) return { ok: false, error: "Hadiah tidak ditemukan." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { error } = await supabase.rpc("gift_answer", { p_id: giftId, p_accept: accept });
  if (error) return { ok: false, error: rpcError(error, "088") };
  revalidatePath("/avatar/toko");
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Bonus album: satu set lengkap = poin sekali seumur akun. */
export async function claimSet(key: string): Promise<ShopResult & { points?: number }> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  const set = SETS.find((x) => x.key === key);
  if (!set) return { ok: false, error: "Set tidak ditemukan." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { data: rows, error: e1 } = await supabase.from("avatar_items").select("item_key, active").eq("user_id", id).in("item_key", set.items);
  if (e1) return { ok: false, error: "Album aktif setelah admin menjalankan SQL 088." };
  const have = new Set(((rows ?? []) as { item_key: string; active: boolean }[]).filter((r) => r.active).map((r) => r.item_key));
  if (!set.items.every((k) => have.has(k))) return { ok: false, error: "Lengkapi dulu semua barang di set ini." };
  const kind = `set_${key}`;
  const { data: before } = await supabase.from("game_claims").select("kind").eq("user_id", id).eq("kind", kind).limit(1);
  if (before?.length) return { ok: false, error: "Bonus set ini sudah diambil." };
  const { error } = await supabase.from("game_claims").insert({ kind, points: set.bonus });
  if (error) return { ok: false, error: "Gagal mengambil bonus. Coba lagi." };
  revalidatePath("/avatar/toko");
  return { ok: true, points: set.bonus };
}

/** Tawarkan barang koleksi di Tukar Koleksi (Plus, SQL 089/092). Pemilik menerima 90% poin saat ditukar. */
export async function marketList(key: string, price: number): Promise<ShopResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  if (!itemOf(key)) return { ok: false, error: "Barang tidak ditemukan." };
  const p = Math.round(Number(price));
  if (!Number.isFinite(p) || p < 10 || p > 5000) return { ok: false, error: "Harga 10 sampai 5.000 poin." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { error } = await supabase.rpc("market_list", { p_key: key, p_price: p });
  if (error) return { ok: false, error: /duplicate|unique/i.test(error.message) ? "Barang ini sudah ditawarkan di Tukar Koleksi." : rpcError(error, "089") };
  revalidatePath("/avatar/tukar");
  revalidatePath("/avatar/toko");
  return { ok: true };
}

/** Tarik tawaran dari Tukar Koleksi. */
export async function marketCancel(listingId: string): Promise<ShopResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  if (!/^[0-9a-f-]{36}$/i.test(listingId)) return { ok: false, error: "Tidak ditemukan." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { error } = await supabase.rpc("market_cancel", { p_id: listingId });
  if (error) return { ok: false, error: rpcError(error, "089") };
  revalidatePath("/avatar/tukar");
  revalidatePath("/avatar/toko");
  return { ok: true };
}

/** Tukar poin dengan barang member lain (Plus). Barang langsung dipakai. */
export async function marketBuy(listingId: string, key: string): Promise<ShopResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo: belanja belum bisa disimpan." };
  if (!/^[0-9a-f-]{36}$/i.test(listingId) || !itemOf(key)) return { ok: false, error: "Tidak ditemukan." };
  const { supabase, id } = await uid();
  if (!id) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { data, error } = await supabase.rpc("market_buy", { p_id: listingId });
  if (error) return { ok: false, error: rpcError(error, "089") };
  const slot = itemOf(key)!.slot;
  if (slot !== "move") await wearAvatarItem(slot, key);
  revalidatePath("/avatar/tukar");
  revalidatePath("/avatar/toko");
  revalidatePath("/dashboard");
  return { ok: true, left: (data as { left?: number } | null)?.left };
}
