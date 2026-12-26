"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { cookies } from "next/headers";
import { getMe } from "@/lib/me";
import { getPockets } from "@/lib/finance-server";
import { SHOP_COOKIE, getMyShop } from "@/lib/shop-server";
import { syncManagedBooks } from "@/lib/biz-connect-server";
import { MAX_BUNDLE, bundleMath, type BundleItem } from "@/lib/bundles";
import { MAX_VARIANTS, cleanSection, combos, productType, sameSection, sectionNames, type VariantOption } from "@/lib/variants";
import { RESERVED_SLUGS, SHOP_CATEGORIES, SLUG_RE, normWa, partsText, slugify, type OrderItem, type OrderStatus } from "@/lib/shop";
import { hoursText, normHours, normProfile } from "@/lib/shop-profile";
import { cleanLink } from "@/lib/safe-path";
import { CAPTCHA_FAIL, verifyCaptcha } from "@/lib/turnstile";
import { RATE_MSG, allowRequest } from "@/lib/rate-limit";
import type { FormState } from "./auth";

const DEMO = "Mode demo: belum bisa disimpan.";
const NOT_READY = "Etalase aktif setelah SQL 056 dijalankan.";
const txt = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max) || null;
const pct = (f: FormData, k: string) => Math.min(90, Math.max(0, Math.round((Number(String(f.get(k) ?? "0").replace(",", ".")) || 0) * 10) / 10));
const money = (v: FormDataEntryValue | null) => Math.max(0, Number(String(v ?? "").replace(/[^\d]/g, "")) || 0);
const url = (v: string | null) => (v && /^https?:\/\//i.test(v) ? v : v ? `https://${v}` : null);

function refreshBiz(slug?: string) {
  for (const p of ["/bisnis", "/bisnis/produk", "/bisnis/pesanan", "/bisnis/toko", "/bisnis/stok", "/bisnis/kasir", "/bisnis/laporan", "/bisnis/pelanggan", "/etalase", "/", "/today"]) revalidatePath(p);
  if (slug) revalidatePath(`/toko/${slug}`);
}

/** Simpan foto profil (tampil di kartu member & saat QR dipindai). */
export async function setAvatar(url: string): Promise<{ error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const { user } = await getMe();
  if (!user) return { error: "Silakan masuk dulu." };
  if (url && !url.startsWith(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/shop/${user.id}/`)) return { error: "Foto tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ avatar_url: url || null }).eq("id", user.id);
  if (error) return { error: NOT_READY };
  revalidatePath("/kartu");
  revalidatePath("/profile");
  return {};
}

async function canSell() {
  const a = await getAccount();
  return a.plan === "plus" || isAdmin(a.role);
}

// ---------------------------------------------------------------------------
// Etalase
// ---------------------------------------------------------------------------
export async function saveShop(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  if (!(await canSell())) return { error: "Etalase Bisnis khusus member Plus & Pro AI." };
  const name = txt(f, "name", 60);
  if (!name) return { error: "Isi nama usaha dulu." };
  const slug = slugify(String(f.get("slug") ?? "") || name);
  if (!SLUG_RE.test(slug) || RESERVED_SLUGS.includes(slug)) return { error: "Alamat link minimal 3 huruf/angka, boleh pakai tanda minus. Coba nama lain." };
  const category = String(f.get("category") ?? "lainnya");
  const wa = normWa(String(f.get("whatsapp") ?? ""));
  if (String(f.get("whatsapp") ?? "").trim() && !wa) return { error: "Nomor WhatsApp belum benar. Contoh: 0812xxxxxxx." };
  // Jam buka (SQL 133). shops.hours tetap diisi ringkasannya untuk bagian lama. Belum diatur = tulisan lama tidak diubah.
  let hours: ReturnType<typeof normHours> = null;
  try {
    hours = normHours(JSON.parse(String(f.get("hours_json") ?? "null")));
  } catch {}
  if (hours?.mode === "week" && !Object.values(hours.week).some((r) => r.length)) return { error: "Pilih minimal satu hari buka, atau pilih Tutup sementara." };
  const row = {
    name,
    slug,
    tagline: txt(f, "tagline", 120),
    about: txt(f, "about", 1500),
    category: SHOP_CATEGORIES.some((c) => c.key === category) ? category : "lainnya",
    whatsapp: wa,
    address: txt(f, "address", 300),
    maps_url: url(txt(f, "maps_url", 500)),
    province: txt(f, "province", 5),
    regency: txt(f, "regency", 8),
    ...(hours ? { hours: hoursText(hours) } : {}),
    logo_url: txt(f, "logo_url", 500),
    cover_url: txt(f, "cover_url", 500),
    theme: ["maroon", "gold", "forest", "ocean", "charcoal"].includes(String(f.get("theme"))) ? String(f.get("theme")) : "maroon",
    links: {
      instagram: txt(f, "instagram", 60)?.replace(/^@/, "") ?? undefined,
      tiktok: txt(f, "tiktok", 60)?.replace(/^@/, "") ?? undefined,
      shopee: url(txt(f, "shopee", 300)) ?? undefined,
      tokopedia: url(txt(f, "tokopedia", 300)) ?? undefined,
      website: url(txt(f, "website", 300)) ?? undefined,
      facebook: cleanLink(f.get("facebook"), 300) || undefined,
      youtube: cleanLink(f.get("youtube"), 300) || undefined,
      x: txt(f, "x", 60)?.replace(/^@/, "") ?? undefined,
    },
    disc_free: pct(f, "disc_free"),
    disc_plus: pct(f, "disc_plus"),
    disc_pro: pct(f, "disc_pro"),
    // Kantong, mimpi & Aktivitas diatur di Bisnis terhubung (25 Des). Form toko hanya mengirim kantong saat membuat bisnis.
    ...(f.has("pocket_id") ? { pocket_id: txt(f, "pocket_id", 40) } : {}),
    ...(f.has("dream_id") ? { dream_id: txt(f, "dream_id", 40) } : {}),
    ...(f.has("workspace_id") ? { workspace_id: txt(f, "workspace_id", 40) } : {}),
    published: f.get("published") === "on",
    updated_at: new Date().toISOString(),
  };
  if (row.published && !row.whatsapp) return { error: "Isi nomor WhatsApp dulu supaya pembeli bisa memesan." };
  const supabase = await createClient();
  const { shop: active, ready, access, shops } = await getMyShop();
  if (!ready) return { error: NOT_READY };
  // Bisnis baru (SQL 098): batas jumlah dari Admin > Paket (fitur shop_multi), dicek juga di database.
  const isNew = f.get("baru") === "1" || !active || !access.owner;
  const shop = isNew ? null : active;
  if (isNew && shops.some((x) => x.mine)) {
    const lim = await getLimit("shop_multi");
    const own = shops.filter((x) => x.mine).length;
    if (lim !== null && own >= Math.max(1, lim)) return { error: lim <= 1 ? "Tambah bisnis kedua khusus Plus & Pro AI." : `Batas paket Anda ${lim} bisnis. Pro AI: tanpa batas.` };
  }
  const save = (r: Record<string, unknown>) => (shop ? supabase.from("shops").update(r).eq("id", shop.id).select("id").single() : supabase.from("shops").insert(r).select("id").single());
  let res = await save(hours ? { ...row, profile: { ...normProfile(shop?.profile), hours } } : row);
  // SQL 133 belum dijalankan: data lain tetap tersimpan.
  if (res.error && /profile/i.test(res.error.message) && /column|schema cache/i.test(res.error.message)) res = await save(row);
  const error = res.error;
  if (error) {
    if (/duplicate|unique/i.test(error.message)) return { error: `Link eclub.co.id/toko/${slug} sudah dipakai. Coba nama lain.` };
    if (/Batas jumlah bisnis/i.test(error.message)) return { error: error.message.replace(/^.*?: /, "") };
    return { error: "Gagal menyimpan: " + error.message };
  }
  // "Saya hanya mengelola" dipilih di awal (SQL 107), bisa diubah lagi kapan saja.
  if (f.get("managed_field") === "1" && res.data?.id) {
    const managed = f.get("managed_only") === "1";
    const m = await supabase.from("shops").update({ managed_only: managed }).eq("id", res.data.id);
    if (!m.error) await syncManagedBooks(res.data.id, "pocket_id" in row ? row.pocket_id : shop?.pocket_id, managed);
  }
  if (isNew && res.data?.id) (await cookies()).set(SHOP_COOKIE, res.data.id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: true });
  refreshBiz(slug);
  if (shop && shop.slug !== slug) revalidatePath(`/toko/${shop.slug}`);
  if (isNew && shops.length) redirect("/bisnis?pesan=" + encodeURIComponent("Bisnis baru siap ✓"));
  return { message: row.published ? "Tersimpan ✓ Etalase Anda sudah tayang." : "Tersimpan ✓ (belum tayang)" };
}

export async function togglePublish(f: FormData) {
  if (isDemoMode) return;
  const { shop, access } = await getMyShop();
  if (!shop || !access.owner) return;
  const on = f.get("on") === "1";
  if (on && !shop.whatsapp) return;
  const supabase = await createClient();
  await supabase.from("shops").update({ published: on, updated_at: new Date().toISOString() }).eq("id", shop.id);
  refreshBiz(shop.slug);
}

/** Unggah gambar (sudah diperkecil di HP) ke folder milik sendiri. */
export async function uploadShopImage(f: FormData): Promise<{ url?: string; error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const avatar = f.get("kind") === "avatar";
  if (!avatar && !(await canSell())) return { error: "Khusus member Plus & Pro AI." };
  const file = f.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih foto dulu." };
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return { error: "Format foto harus JPG, PNG, atau WEBP." };
  if (file.size > 2_500_000) return { error: "Foto terlalu besar (maks 2,5 MB)." };
  const { user } = await getMe();
  if (!user) return { error: "Silakan masuk dulu." };
  const supabase = await createClient();
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const stem = `${user.id}/${avatar ? "avatar-" : ""}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `${stem}.${ext}`;
  const { error } = await supabase.storage.from("shop").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) return { error: /bucket|not found/i.test(error.message) ? NOT_READY : "Gagal mengunggah: " + error.message };
  // Foto asli sebelum dipotong, supaya zoom bisa diatur ulang. Gagal = tidak apa-apa, hasil potongan tetap dipakai.
  const orig = f.get("original");
  if (orig instanceof File && orig.size > 0 && orig.size <= 2_500_000 && orig.type === file.type) await supabase.storage.from("shop").upload(`${stem}-asli.${ext}`, orig, { contentType: file.type, cacheControl: "31536000" });
  return { url: supabase.storage.from("shop").getPublicUrl(path).data.publicUrl };
}

// ---------------------------------------------------------------------------
// Produk
// ---------------------------------------------------------------------------
const NEED_138 = "Varian produk aktif setelah SQL 138 dijalankan.";
const rpcMissing = (m: string) => /shop_variants_save/i.test(m) && /schema cache|does not exist|could not find/i.test(m);
const variantErr = (m: string) => (rpcMissing(m) ? NEED_138 : /duplicate|unique/i.test(m) ? "Ada varian yang namanya sama. Periksa lagi pilihannya." : m.replace(/^.*?error:\s*/i, ""));
const photoList = (v: unknown) => (Array.isArray(v) ? v : []).filter((u): u is string => typeof u === "string" && /^https:\/\//.test(u)).slice(0, 5);
const dec2 = (v: unknown) => Math.max(0, Math.round((Number(String(v ?? "").replace(",", ".")) || 0) * 100) / 100);

export async function saveShopProduct(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const { shop, ready, catalog, access } = await getMyShop();
  if (shop && !access.owner) return { error: "Produk hanya bisa diubah pemilik bisnis." };
  if (!ready) return { error: NOT_READY };
  if (!shop) return { error: "Buat etalase dulu." };
  const name = txt(f, "name", 80);
  if (!name) return { error: "Isi nama produk." };
  // price = yang dibayar pembeli, compare_price = harga awal bila sedang diskon.
  const price = money(f.get("price"));
  const compare = money(f.get("compare_price"));
  if (compare && compare <= price) return { error: "Harga setelah diskon harus lebih rendah dari harga awal." };
  let photos: string[] = [];
  let variants: { options: VariantOption[]; rows: unknown[] } | null = null;
  try {
    photos = photoList(JSON.parse(String(f.get("photos") ?? "[]")));
    variants = JSON.parse(String(f.get("variants") ?? "null"));
  } catch {
    return { error: "Isi formulir belum terbaca. Coba lagi." };
  }
  const id = String(f.get("id") ?? "");
  const before = id ? catalog.find((p) => p.id === id) : null;
  if (id && !before) return { error: "Produk ini sudah tidak ada." };
  if (before?.bundle?.length) return { error: "Ini paket. Buka lewat tombol Ubah paket." };
  const withVariants = !!variants?.rows?.length;
  if (withVariants && !(await canSell())) return { error: "Varian produk khusus member Plus & Pro AI." };
  const row = {
    shop_id: shop.id,
    name,
    description: txt(f, "description", 2000),
    price,
    compare_price: compare || null,
    unit: txt(f, "unit", 20),
    photos,
    fin_product_id: txt(f, "fin_product_id", 40),
    available: f.get("available") === "on",
    featured: f.get("featured") === "on",
  };
  const supabase = await createClient();
  const ptype = productType(txt(f, "ptype", 30))?.key ?? null;
  // Varian dimatikan: kembali jadi produk biasa sebelum stoknya diisi.
  if (before?.has_variants && !withVariants) {
    const { error } = await supabase.rpc("shop_variants_save", { p_product: id, p: { rows: [], ptype } });
    if (error) return { error: variantErr(error.message) };
  }
  // SQL 057: modal, stok, tampil online. Produk bervarian: stoknya ada di tiap varian.
  const track = f.get("track_stock") === "on";
  const wantStock = dec2(f.get("stock"));
  const v2: Record<string, unknown> = { cost: money(f.get("cost")), sku: txt(f, "sku", 40), online: f.get("online") === "on", track_stock: track && !withVariants, min_stock: dec2(f.get("min_stock")) };
  if (track && !withVariants && !before?.track_stock) v2.stock = wantStock;
  const typed = cleanSection(f.get("section"));
  const section = typed ? (sameSection(typed, sectionNames(catalog)) ?? typed) : null;
  const put = (r: Record<string, unknown>) => (id ? supabase.from("shop_products").update(r).eq("id", id).select("id").single() : supabase.from("shop_products").insert(r).select("id").single());
  let res = await put({ ...row, ...v2, section });
  // SQL 133 belum dijalankan: simpan tanpa kategori.
  if (res.error && /section/i.test(res.error.message) && /column|schema cache/i.test(res.error.message)) res = await put({ ...row, ...v2 });
  if (res.error && /column|schema cache/i.test(res.error.message)) res = await put(row);
  if (res.error || !res.data) return { error: "Gagal menyimpan: " + (res.error?.message ?? "coba lagi") };
  if (withVariants) {
    const { error } = await supabase.rpc("shop_variants_save", { p_product: res.data.id, p: { ptype, options: variants!.options, rows: variants!.rows, track, min: dec2(f.get("min_stock")) } });
    if (error) {
      if (!id) await supabase.from("shop_products").delete().eq("id", res.data.id);
      refreshBiz(shop.slug);
      return { error: `${id ? "Data produk tersimpan, tapi variannya belum. " : ""}${variantErr(error.message)}` };
    }
  } else if (ptype && ptype !== before?.ptype) await supabase.from("shop_products").update({ ptype }).eq("id", res.data.id);
  // Stok diubah pada produk yang sudah dipantau: simpan selisih dari angka saat formulir dibuka, supaya penjualan di antaranya tidak hilang.
  if (track && !withVariants && before?.track_stock && f.get("stock") !== null) {
    const was = f.has("stock_was") ? dec2(f.get("stock_was")) : Number(before.stock ?? 0);
    const diff = Math.round((wantStock - was) * 100) / 100;
    if (diff) await supabase.rpc("shop_stock_in", { p_shop: shop.id, p_items: [{ id, qty: diff }], p_kind: "adjust", p_note: "Diubah di halaman Produk" });
  }
  await supabase.from("shops").update({ updated_at: new Date().toISOString() }).eq("id", shop.id);
  refreshBiz(shop.slug);
  return { message: id ? "Produk diperbarui ✓" : "Produk ditambahkan ✓" };
}

/** Buat atau ubah paket (SQL 143). Isinya produk atau varian yang sudah ada; stok dan modalnya dihitung dari isi, jadi tidak disimpan. */
export async function saveBundle(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const { shop, products, catalog, access } = await getMyShop();
  if (!shop) return { error: "Buat etalase dulu." };
  if (!access.owner) return { error: "Paket hanya bisa diubah pemilik bisnis." };
  if (!(await canSell())) return { error: "Paket produk khusus member Plus & Pro AI." };
  const name = txt(f, "name", 80);
  if (!name) return { error: "Isi nama paket." };
  const id = String(f.get("id") ?? "");
  if (id && !catalog.some((p) => p.id === id && p.bundle?.length)) return { error: "Paket ini sudah tidak ada." };
  let items: BundleItem[] = [];
  let photos: string[] = [];
  try {
    items = (JSON.parse(String(f.get("bundle") ?? "[]")) as BundleItem[]).map((x) => ({ id: String(x.id), qty: Math.min(999, dec2(x.qty)) })).filter((x) => x.qty > 0);
    photos = photoList(JSON.parse(String(f.get("photos") ?? "[]")));
  } catch {
    return { error: "Isi formulir belum terbaca. Coba lagi." };
  }
  if (items.reduce((n, x) => n + x.qty, 0) <= 1) return { error: "Pilih minimal 2 barang untuk isi paket." };
  if (items.length > MAX_BUNDLE) return { error: `Paling banyak ${MAX_BUNDLE} jenis barang dalam satu paket.` };
  const find = (pid: string) => products.find((p) => p.id === pid);
  if (!bundleMath(items, find).ok) return { error: "Ada isi paket yang sudah tidak ada. Hapus dari daftar, lalu pilih gantinya." };
  const price = money(f.get("price"));
  if (!price) return { error: "Isi harga paket." };
  const typed = cleanSection(f.get("section"));
  // Belum ada foto: pakai foto pertama tiap isinya, supaya kartunya tidak kosong.
  if (!photos.length) photos = [...new Set(items.map((x) => find(x.id)?.photos[0]).filter((u): u is string => !!u))].slice(0, 5);
  const row = { shop_id: shop.id, name, description: txt(f, "description", 2000), price, compare_price: null, unit: txt(f, "unit", 20) ?? "paket", photos, bundle: items, section: typed ? (sameSection(typed, sectionNames(catalog)) ?? typed) : null, available: f.get("available") === "on", featured: f.get("featured") === "on", online: f.get("online") === "on" };
  const supabase = await createClient();
  const { error } = id ? await supabase.from("shop_products").update(row).eq("id", id).eq("shop_id", shop.id) : await supabase.from("shop_products").insert(row);
  if (error) return { error: /column|schema cache/i.test(error.message) ? "Paket produk aktif setelah SQL 143 dijalankan." : error.message };
  await supabase.from("shops").update({ updated_at: new Date().toISOString() }).eq("id", shop.id);
  refreshBiz(shop.slug);
  return { message: id ? "Paket diperbarui ✓" : "Paket ditambahkan ✓" };
}

export type BulkRow = { key: string; name: string; description: string; section: string; price: number; compare: number | null; cost: number; unit: string; photos: string[]; ptype: string; track: boolean; stock: string; min: string; options: VariantOption[] };

/** Unggah banyak produk (paling banyak 10 per kiriman). Tiap produk berdiri sendiri: yang gagal dikembalikan dengan alasannya. */
export async function saveProductBatch(rows: BulkRow[]): Promise<{ error?: string; results?: { key: string; error?: string }[] }> {
  if (isDemoMode) return { error: DEMO };
  if (!(await canSell())) return { error: "Unggah banyak produk khusus member Plus & Pro AI." };
  const { shop, catalog, access } = await getMyShop();
  if (!shop || !access.owner) return { error: "Produk hanya bisa ditambah pemilik bisnis." };
  if (!Array.isArray(rows) || !rows.length || rows.length > 10) return { error: "Tidak ada produk untuk disimpan." };
  const supabase = await createClient();
  const names = sectionNames(catalog);
  const results: { key: string; error?: string }[] = [];
  for (const r of rows) {
    const key = String(r.key);
    const name = String(r.name ?? "").trim().slice(0, 80);
    const price = Math.max(0, Math.round(Number(r.price) || 0));
    const compare = Math.max(0, Math.round(Number(r.compare) || 0));
    if (!name) { results.push({ key, error: "Isi nama produk." }); continue; }
    if (compare && compare <= price) { results.push({ key, error: "Harga setelah diskon harus lebih rendah dari harga awal." }); continue; }
    const typed = cleanSection(r.section);
    const section = typed ? (sameSection(typed, names) ?? typed) : null;
    if (section && !names.includes(section)) names.push(section);
    const options = (Array.isArray(r.options) ? r.options : []).filter((o) => o?.name && Array.isArray(o.values) && o.values.length);
    const values = combos(options);
    if (values.length > MAX_VARIANTS) { results.push({ key, error: `Variannya ${values.length}. Paling banyak ${MAX_VARIANTS}.` }); continue; }
    const cost = Math.max(0, Math.round(Number(r.cost) || 0));
    const track = !!r.track;
    const ptype = productType(r.ptype)?.key ?? null;
    const { data, error } = await supabase
      .from("shop_products")
      .insert({ shop_id: shop.id, name, description: String(r.description ?? "").trim().slice(0, 2000) || null, price, compare_price: compare || null, unit: String(r.unit ?? "").trim().slice(0, 20) || null, photos: photoList(r.photos), section, cost, track_stock: track && !values.length, stock: track && !values.length ? dec2(r.stock) : 0, min_stock: track ? dec2(r.min) : 0 })
      .select("id")
      .single();
    if (error || !data) { results.push({ key, error: "Belum tersimpan. Coba lagi." }); continue; }
    if (values.length) {
      const v = await supabase.rpc("shop_variants_save", { p_product: data.id, p: { ptype, options, track, min: dec2(r.min), rows: values.map((x) => ({ values: x, price, compare: compare || null, cost, stock: track ? String(dec2(r.stock)) : "" })) } });
      if (v.error) {
        await supabase.from("shop_products").delete().eq("id", data.id);
        results.push({ key, error: variantErr(v.error.message) });
        continue;
      }
    } else if (ptype) await supabase.from("shop_products").update({ ptype }).eq("id", data.id);
    results.push({ key });
  }
  await supabase.from("shops").update({ updated_at: new Date().toISOString() }).eq("id", shop.id);
  refreshBiz(shop.slug);
  return { results };
}

/** Isi atau ganti kategori beberapa produk sekaligus. Dipakai untuk merapikan dan untuk mengganti nama atau menggabungkan kategori. */
export async function setProductSection(ids: string[], name: string): Promise<{ error?: string; count?: number; section?: string | null }> {
  if (isDemoMode) return { error: DEMO };
  const { shop, catalog, access } = await getMyShop();
  if (!shop || !access.owner) return { error: "Produk hanya bisa diubah pemilik bisnis." };
  const own = catalog.filter((p) => ids.includes(p.id)).map((p) => p.id);
  if (!own.length) return { error: "Pilih produknya dulu." };
  const typed = cleanSection(name);
  // Kategori lain yang sama dipakai; ganti "jersey" jadi "Jersey" pada kategori itu sendiri tetap boleh.
  const others = sectionNames(catalog.filter((p) => !own.includes(p.id)));
  const section = typed ? (sameSection(typed, others) ?? typed) : null;
  const supabase = await createClient();
  const { error } = await supabase.from("shop_products").update({ section }).in("id", own).eq("shop_id", shop.id);
  if (error) return { error: "Gagal menyimpan. Coba lagi." };
  refreshBiz(shop.slug);
  return { count: own.length, section };
}

export async function toggleShopProduct(f: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.from("shop_products").update({ available: f.get("on") === "1" }).eq("id", String(f.get("id")));
  const { shop } = await getMyShop();
  refreshBiz(shop?.slug);
}

export async function deleteShopProduct(f: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.from("shop_products").delete().eq("id", String(f.get("id")));
  const { shop } = await getMyShop();
  refreshBiz(shop?.slug);
}

// ---------------------------------------------------------------------------
// Pesanan
// ---------------------------------------------------------------------------
export type PlaceResult = { error?: string; code?: string; id?: string; subtotal?: number; discount?: number; pct?: number; total?: number; memberNo?: string | null; tier?: string | null; codeName?: string | null };

/** Cek kode diskon (username EClub atau nomor member) sebelum memesan. */
export async function checkMemberCode(shopId: string, code: string): Promise<{ ok: boolean; name?: string; tier?: string; pct?: number; error?: string }> {
  if (!(await allowRequest("member-code", 20, 15 * 60_000))) return { ok: false, error: RATE_MSG };
  if (isDemoMode) return { ok: false, error: DEMO };
  const c = code.trim().slice(0, 30);
  if (!c) return { ok: false, error: "Ketik username atau nomor member." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_check_code", { p_shop: shopId, p_code: c });
  if (error) return { ok: false, error: "Kode belum bisa dicek. Coba lagi." };
  const r = (Array.isArray(data) ? data[0] : data) as { ok: boolean; member_name: string | null; tier: string | null; pct: number; message: string | null } | null;
  if (!r?.ok) return { ok: false, error: r?.message ?? "Kode tidak dikenal." };
  return { ok: true, name: r.member_name ?? "Member", tier: r.tier ?? "free", pct: Number(r.pct) || 0 };
}

/** Dipanggil dari etalase umum (boleh tanpa login). Harga & diskon dihitung di database. */
export async function placeOrder(input: { shopId: string; items: { id: string; qty: number }[]; name: string; wa: string; address: string; note: string; code?: string; captcha?: string }): Promise<PlaceResult> {
  if (isDemoMode) return { error: DEMO };
  if (!(await allowRequest("order", 10, 15 * 60_000))) return { error: RATE_MSG };
  if (!(await verifyCaptcha(String(input.captcha ?? "").slice(0, 4096)))) return { error: CAPTCHA_FAIL };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_place_order", {
    p_shop: input.shopId,
    p_items: input.items.slice(0, 50).map((i) => ({ id: i.id, qty: Math.max(1, Math.min(999, Math.round(i.qty))) })),
    p_name: input.name.slice(0, 80),
    p_wa: input.wa.slice(0, 20),
    p_address: input.address.slice(0, 400),
    p_note: input.note.slice(0, 400),
    p_code: input.code?.trim().slice(0, 30) || null,
  });
  if (error) return { error: error.message.replace(/^.*?:\s*/, "") || "Gagal membuat pesanan." };
  const r = (Array.isArray(data) ? data[0] : data) as { order_id: string; order_code: string; subtotal: number; discount_pct: number; discount: number; total: number; member_no: string | null; tier: string | null; code_name: string | null };
  revalidatePath("/bisnis");
  revalidatePath("/bisnis/pesanan");
  return { id: r.order_id, code: r.order_code, subtotal: Number(r.subtotal), discount: Number(r.discount), pct: Number(r.discount_pct), total: Number(r.total), memberNo: r.member_no, tier: r.tier, codeName: r.code_name };
}

export async function setOrderStatus(f: FormData) {
  if (isDemoMode) return;
  const status = String(f.get("status")) as OrderStatus;
  if (!["new", "process", "sent", "cancel"].includes(status)) return;
  const supabase = await createClient();
  const id = String(f.get("id"));
  await supabase.from("shop_orders").update({ status, updated_at: new Date().toISOString() }).eq("id", id).neq("status", "done");
  if (status === "cancel") await supabase.rpc("shop_stock_back", { p_order: id });
  refreshBiz();
  revalidatePath(`/bisnis/pesanan/${f.get("id")}`);
}

/** Ubah isi pesanan (tambah / kurangi / hapus item, ubah harga & diskon). */
export async function saveOrderItems(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const id = String(f.get("id"));
  let items: OrderItem[] = [];
  try {
    items = (JSON.parse(String(f.get("items") ?? "[]")) as OrderItem[])
      .map((i) => ({ id: String(i.id || "manual"), name: String(i.name || "").trim().slice(0, 80), price: Math.max(0, Math.round(Number(i.price) || 0)), qty: Math.max(1, Math.min(999, Math.round(Number(i.qty) || 1))) }))
      .filter((i) => i.name)
      .slice(0, 50);
  } catch {
    return { error: "Isi pesanan tidak valid." };
  }
  if (!items.length) return { error: "Pesanan minimal berisi 1 item." };
  const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
  const discount = Math.min(subtotal, money(f.get("discount")));
  const supabase = await createClient();
  const { error } = await supabase
    .from("shop_orders")
    .update({ items, subtotal, discount, total: subtotal - discount, buyer_name: txt(f, "buyer_name", 80) ?? "Pembeli", buyer_address: txt(f, "buyer_address", 400), note: txt(f, "note", 400), updated_at: new Date().toISOString() })
    .eq("id", id)
    .neq("status", "done");
  if (error) return { error: "Gagal menyimpan: " + error.message };
  revalidatePath(`/bisnis/pesanan/${id}`);
  refreshBiz();
  return { message: "Pesanan diperbarui ✓" };
}

/** Jadikan tugas di Aktivitas yang terhubung dengan etalase. */
export async function orderToTask(f: FormData) {
  if (isDemoMode) return;
  const { shop } = await getMyShop();
  const { user } = await getMe();
  if (!shop?.workspace_id || !user) return;
  const id = String(f.get("id"));
  const supabase = await createClient();
  const { data: o } = await supabase.from("shop_orders").select("code, buyer_name, items, total, buyer_address").eq("id", id).maybeSingle();
  if (!o) return;
  const items = (o.items as OrderItem[]).map((i) => `${i.qty}x ${i.name}${i.parts?.length ? ` (isi: ${partsText(i.parts)})` : ""}`).join(", ");
  await supabase.from("ws_tasks").insert({
    workspace_id: shop.workspace_id,
    title: `Pesanan #${o.code} · ${o.buyer_name}`.slice(0, 160),
    description: `${items}\nTotal Rp${Number(o.total).toLocaleString("id-ID")}${o.buyer_address ? `\nAlamat: ${o.buyer_address}` : ""}`.slice(0, 2000),
    assignee_id: user.id,
  });
  revalidatePath(`/tim/${shop.workspace_id}`);
  revalidatePath("/today");
}

export async function deleteOrder(f: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.from("shop_orders").delete().eq("id", String(f.get("id"))).neq("status", "done");
  refreshBiz();
  redirect("/bisnis/pesanan?s=semua");
}
