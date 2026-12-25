"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getAccount, isAdmin } from "@/lib/plans";
import { getMyShop } from "@/lib/shop-server";
import { googleLink, isPhotoUrl, normProfile, validDate, type PostKind } from "@/lib/shop-profile";
import type { Shop } from "@/lib/shop";
import { RATE_MSG, allowRequest } from "@/lib/rate-limit";
import { CAPTCHA_FAIL, verifyCaptcha } from "@/lib/turnstile";
import type { FormState } from "./auth";

/** Profil toko lengkap (SQL 133): info, galeri, kabar, dan ulasan. */
const DEMO = "Mode demo: belum bisa disimpan.";
const NEED = "Bagian ini aktif setelah SQL 133 dijalankan.";
const fail = (m: string) => (/column|schema cache|does not exist|could not find/i.test(m) ? NEED : m.replace(/^.*?:\s*/, "") || "Gagal menyimpan. Coba lagi.");
const txt = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max) || null;

/** Bisnis yang sedang dibuka, hanya untuk pemiliknya yang masih Plus / Pro AI. */
async function mine(): Promise<{ shop: Shop } | { error: string }> {
  if (isDemoMode) return { error: DEMO };
  const [{ shop, access }, a] = await Promise.all([getMyShop(), getAccount()]);
  if (!shop || !access.owner) return { error: "Hanya pemilik bisnis yang bisa mengubah ini." };
  if (a.plan !== "plus" && !isAdmin(a.role)) return { error: "Profil toko khusus member Plus & Pro AI." };
  return { shop };
}
function refresh(slug: string) {
  revalidatePath(`/toko/${slug}`);
  revalidatePath("/etalase");
}
async function patch(shop: Shop, part: Record<string, unknown>): Promise<string | null> {
  const supabase = await createClient();
  const profile = normProfile({ ...normProfile(shop.profile), ...part });
  const { error } = await supabase.from("shops").update({ profile, updated_at: new Date().toISOString() }).eq("id", shop.id);
  if (error) return fail(error.message);
  refresh(shop.slug);
  return null;
}
const json = (f: FormData, k: string): unknown => {
  try {
    return JSON.parse(String(f.get(k) ?? "null"));
  } catch {
    return null;
  }
};

export async function saveShopInfo(_: FormState, f: FormData): Promise<FormState> {
  const m = await mine();
  if ("error" in m) return m;
  const year = String(f.get("opened_year") ?? "").trim();
  const month = String(f.get("opened_month") ?? "");
  if (year && (!/^(19|20)\d{2}$/.test(year) || Number(year) > new Date().getFullYear())) return { error: "Tahun buka belum benar. Contoh: 2019." };
  const error = await patch(m.shop, {
    cats: f.getAll("cats").map(String).filter((c) => c !== m.shop.category),
    opened: year ? (month ? `${year}-${month}` : year) : "",
    phone: txt(f, "phone", 20) ?? "",
    attrs: f.getAll("attrs").map(String),
    area: json(f, "area"),
    faqs: json(f, "faqs"),
  });
  return error ? { error } : { message: "Tersimpan ✓ Sudah tampil di etalase.", refresh: true };
}

/** Link Google Maps (kolom yang sama dengan tombol Rute) untuk tombol ulasan Google. Isi ulasan Google tidak disalin atau disimpan. */
export async function saveGoogleReview(_: FormState, f: FormData): Promise<FormState> {
  const m = await mine();
  if ("error" in m) return m;
  const maps = txt(f, "maps_url", 500);
  if (maps && !googleLink(maps)) return { error: "Link Google Maps belum benar. Buka toko Anda di Google Maps, tekan Bagikan, lalu salin linknya." };
  const supabase = await createClient();
  const { error } = await supabase.from("shops").update({ maps_url: maps ? googleLink(maps) : null }).eq("id", m.shop.id);
  if (error) return { error: fail(error.message) };
  refresh(m.shop.slug);
  return { message: maps ? "Tersimpan ✓ Tombol Google tampil di halaman toko." : "Tombol Google dimatikan.", refresh: true };
}

export async function saveShopGallery(gallery: { u: string; k: string }[]): Promise<{ error?: string }> {
  const m = await mine();
  if ("error" in m) return m;
  const error = await patch(m.shop, { gallery });
  return error ? { error } : {};
}

export async function saveShopPost(_: FormState, f: FormData): Promise<FormState> {
  const m = await mine();
  if ("error" in m) return m;
  const title = txt(f, "title", 80);
  if (!title) return { error: "Isi judulnya dulu." };
  const kind = String(f.get("kind") ?? "news");
  const photo = txt(f, "photo", 500);
  const starts = txt(f, "starts_on", 10);
  const ends = txt(f, "ends_on", 10);
  if ((starts && !validDate(starts)) || (ends && !validDate(ends))) return { error: "Tanggal belum benar." };
  if (starts && ends && ends < starts) return { error: "Tanggal berakhir harus setelah tanggal mulai." };
  const row = { kind: (["news", "offer", "event"].includes(kind) ? kind : "news") as PostKind, title, body: txt(f, "body", 1000), photo: photo && isPhotoUrl(photo) ? photo : null, starts_on: starts, ends_on: ends };
  const id = String(f.get("id") ?? "");
  const supabase = await createClient();
  const { error } = id ? await supabase.from("shop_posts").update(row).eq("id", id).eq("shop_id", m.shop.id) : await supabase.from("shop_posts").insert({ ...row, shop_id: m.shop.id });
  if (error) return { error: fail(error.message) };
  refresh(m.shop.slug);
  return { message: id ? "Kabar diperbarui ✓" : "Kabar tayang ✓", refresh: true };
}

export async function deleteShopPost(f: FormData) {
  const m = await mine();
  if ("error" in m) return;
  const supabase = await createClient();
  await supabase.from("shop_posts").delete().eq("id", String(f.get("id"))).eq("shop_id", m.shop.id);
  refresh(m.shop.slug);
  revalidatePath("/bisnis/toko");
}

export async function replyReview(_: FormState, f: FormData): Promise<FormState> {
  const m = await mine();
  if ("error" in m) return m;
  const supabase = await createClient();
  const { error } = await supabase.rpc("shop_review_reply", { p_id: String(f.get("id")), p_text: String(f.get("reply") ?? "").slice(0, 1000) });
  if (error) return { error: fail(error.message) };
  refresh(m.shop.slug);
  return { message: "Balasan tersimpan ✓", refresh: true };
}

export async function reportReview(id: string, reason: string): Promise<{ error?: string }> {
  const m = await mine();
  if ("error" in m) return m;
  const supabase = await createClient();
  const { error } = await supabase.rpc("shop_review_report", { p_id: id, p_reason: reason.slice(0, 200) });
  if (error) return { error: fail(error.message) };
  revalidatePath("/bisnis/toko");
  return {};
}

/** Admin EClub: sembunyikan / tampilkan ulasan (dicek juga di database). */
export async function hideReview(f: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.rpc("shop_review_hide", { p_id: String(f.get("id")), p_on: f.get("on") === "1" });
  revalidatePath(`/toko/${String(f.get("slug"))}`);
}

/** Dipanggil pembeli dari etalase umum (boleh tanpa akun). Kode pesanan dicek di database. */
export async function sendReview(input: { shopId: string; slug: string; code: string; rating: number; body: string; name: string; captcha?: string }): Promise<{ error?: string; updated?: boolean }> {
  if (isDemoMode) return { error: DEMO };
  if (!(await allowRequest("review", 8, 15 * 60_000))) return { error: RATE_MSG };
  if (!(await verifyCaptcha(String(input.captcha ?? "").slice(0, 4096)))) return { error: CAPTCHA_FAIL };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_review_add", { p_shop: input.shopId, p_code: input.code.slice(0, 20), p_rating: Math.round(input.rating), p_body: input.body.slice(0, 1000), p_name: input.name.slice(0, 40) });
  if (error) return { error: fail(error.message) };
  if (/^[a-z0-9-]{3,30}$/.test(input.slug)) refresh(input.slug);
  return { updated: data === "updated" };
}
