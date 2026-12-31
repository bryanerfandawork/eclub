"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getAccount, isAdmin } from "@/lib/plans";
import { getBooks, getPockets } from "@/lib/finance-server";
import { canShop, getMyShop } from "@/lib/shop-server";
import { getMaterials, syncManagedBooks } from "@/lib/biz-connect-server";
import { DEFAULT_SPLIT, LEGAL_FORMS, LINK_ROLES, recipeHpp, type Recipe, type RecipeLine, type SplitRow } from "@/lib/biz-connect";
import type { FormState } from "./auth";

const DEMO = "Mode demo: belum bisa disimpan.";
const NEED = "Fitur ini aktif setelah SQL 107 dijalankan.";
const missing = (m: string) => /does not exist|schema cache|Could not find|column/i.test(m);
const clean = (m: string) => (missing(m) ? NEED : m.replace(/^.*?: /, ""));
const UUID = /^[0-9a-f-]{36}$/;

function refresh(extra: string[] = []) {
  for (const p of ["/bisnis", "/bisnis/produksi", "/bisnis/stok", "/bisnis/laporan", "/bisnis/terhubung", "/bisnis/legal", ...extra]) revalidatePath(p);
}

/** Pemilik Plus/admin atas bisnis yang sedang dibuka. */
async function ownerCtx() {
  const ctx = await getMyShop();
  if (!ctx.shop || !ctx.access.owner) return null;
  const a = await getAccount();
  return a.plan === "plus" || isAdmin(a.role) ? ctx : null;
}
/** Pemilik Plus, atau operator stok. */
async function stockCtx() {
  const ctx = await getMyShop();
  if (!ctx.shop) return null;
  if (ctx.access.owner) return ownerCtx();
  return canShop(ctx.access, "stok") ? ctx : null;
}

// =====================================================================
// Hubungkan bisnis + "saya hanya mengelola"
// =====================================================================
export async function saveConnect(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await ownerCtx();
  if (!ctx?.shop) return { error: "Pengaturan ini khusus pemilik bisnis dengan paket Plus." };
  const shop = ctx.shop;
  const managed = f.get("managed_only") === "on";
  const auto = f.get("auto_produce") === "on";
  const channels = f.getAll("ch").map(String).filter((c) => ["push", "wa", "email"].includes(c));
  const roles = new Set<string>(LINK_ROLES.map((r) => r.key));
  const acts = f.getAll("act").map(String).filter((v) => UUID.test(v)).slice(0, 30);
  const books = f.getAll("book").map(String).filter((v) => UUID.test(v)).slice(0, 30);
  const pick = (k: string) => (f.has(k) ? { [k]: UUID.test(String(f.get(k))) ? String(f.get(k)) : null } : {});
  // Aktivitas utama (dipakai kasir/shift lama): tetap yang lama bila masih dicentang, kalau tidak yang pertama.
  const main = shop.workspace_id && acts.includes(shop.workspace_id) ? shop.workspace_id : (acts[0] ?? null);
  const supabase = await createClient();
  const { error } = await supabase
    .from("shops")
    .update({ managed_only: managed, auto_produce: auto, alert_channels: channels, workspace_id: main, ...pick("pocket_id"), ...pick("dream_id"), updated_at: new Date().toISOString() })
    .eq("id", shop.id);
  if (error) return { error: clean(error.message) };
  // Satu Aktivitas boleh banyak peran (SQL 137): centang beberapa jenis + ketik peran sendiri, dipisah koma.
  const actRows = acts.flatMap((id) => {
    const picked = [...new Set(f.getAll(`roles_${id}`).map(String).filter((r) => roles.has(r) && r !== "lainnya"))];
    const custom = [...new Set(String(f.get(`custom_${id}`) ?? "").split(",").map((x) => x.trim().slice(0, 40)).filter(Boolean))].slice(0, 6);
    const list = [...picked.map((role) => ({ role, label: null as string | null })), ...custom.map((label) => ({ role: "lainnya", label }))];
    return (list.length ? list : [{ role: "lainnya", label: null }]).map((r) => ({ shop_id: shop.id, kind: "activity", ref_id: id, ...r }));
  });
  const rows = [...actRows, ...books.map((id) => ({ shop_id: shop.id, kind: "book", ref_id: id, role: "keuangan" }))];
  const del = await supabase.from("shop_links").delete().eq("shop_id", shop.id);
  if (del.error) return { error: clean(del.error.message) };
  if (rows.length) {
    const ins = await supabase.from("shop_links").insert(rows);
    if (ins.error && /duplicate|unique/i.test(ins.error.message)) {
      // Sebelum SQL 137: satu Aktivitas hanya satu peran. Simpan peran pertama saja supaya sambungan tidak hilang.
      const one = rows.filter((r, i) => rows.findIndex((x) => x.kind === r.kind && x.ref_id === r.ref_id) === i);
      await supabase.from("shop_links").insert(one);
      return { error: "Tersimpan, tapi baru 1 peran per Aktivitas. Beberapa peran sekaligus aktif setelah SQL 137 dijalankan." };
    }
    if (ins.error) return { error: clean(ins.error.message) };
  }
  const pocket = f.has("pocket_id") && UUID.test(String(f.get("pocket_id"))) ? String(f.get("pocket_id")) : shop.pocket_id;
  await syncManagedBooks(shop.id, pocket, managed, books);
  refresh(["/keuangan", "/dashboard", ...acts.map((a) => `/tim/${a}`)]);
  return { message: managed ? "Tersimpan ✓ Uang & stok bisnis ini tidak dihitung sebagai kekayaan Anda." : "Tersimpan ✓ Semua sudah terhubung.", refresh: true };
}

// =====================================================================
// Bahan baku
// =====================================================================
export async function saveMaterial(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await stockCtx();
  if (!ctx?.shop) return { error: "Khusus pemilik Plus atau operator stok." };
  const name = String(f.get("name") ?? "").trim().slice(0, 80);
  if (!name) return { error: "Isi nama bahan." };
  const num = (k: string) => Math.max(0, Number(String(f.get(k) ?? "").replace(",", ".")) || 0);
  const row = {
    name,
    unit: String(f.get("unit") ?? "").trim().slice(0, 20) || "pcs",
    price: Math.round(Number(String(f.get("price") ?? "").replace(/\D/g, "")) || 0),
    track_stock: f.get("track") === "on",
    stock: num("stock"),
    min_stock: num("min"),
  };
  const id = String(f.get("id") ?? "");
  const supabase = await createClient();
  const { error } = UUID.test(id)
    ? await supabase.from("shop_materials").update(row).eq("id", id).eq("shop_id", ctx.shop.id)
    : await supabase.from("shop_materials").insert({ ...row, shop_id: ctx.shop.id, owner_id: ctx.shop.owner_id });
  if (error) return { error: clean(error.message) };
  refresh();
  return { message: "Bahan tersimpan ✓ HPP produk yang memakai bahan ini ikut diperbarui.", refresh: true };
}

export async function deleteMaterial(f: FormData) {
  if (isDemoMode) return;
  const ctx = await stockCtx();
  if (!ctx?.shop) return;
  const supabase = await createClient();
  await supabase.from("shop_materials").delete().eq("id", String(f.get("id"))).eq("shop_id", ctx.shop.id);
  refresh();
}

// =====================================================================
// Resep & HPP per produk
// =====================================================================
export async function saveRecipe(input: { productId: string; recipe: Recipe; reorder: number; applyCost: boolean }): Promise<{ error?: string; message?: string; hpp?: number }> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await ownerCtx();
  if (!ctx?.shop) return { error: "Resep hanya bisa diubah pemilik bisnis (Plus)." };
  const prod = ctx.products.find((p) => p.id === input.productId);
  if (!prod) return { error: "Produk tidak ditemukan." };
  const mats = await getMaterials(ctx.shop.id);
  const lines: RecipeLine[] = (input.recipe.lines ?? [])
    .map((l) => ({
      m: l.m && mats.some((m) => m.id === l.m) ? l.m : null,
      name: String(l.name ?? "").trim().slice(0, 80),
      qty: Math.max(0, Number(l.qty) || 0),
      unit: String(l.unit ?? "").trim().slice(0, 20),
      cost: Math.max(0, Math.round(Number(l.cost) || 0)),
    }))
    .filter((l) => l.m || l.name)
    .slice(0, 40);
  const recipe: Recipe = { lines, yield: Math.max(0, Number(input.recipe.yield) || 0), overhead: Math.max(0, Math.round(Number(input.recipe.overhead) || 0)), perUnit: Math.max(0, Math.round(Number(input.recipe.perUnit) || 0)) };
  const { hpp } = recipeHpp(recipe, mats);
  recipe.hpp = hpp;
  const row: Record<string, unknown> = { recipe, produced: lines.length > 0, reorder_qty: Math.max(0, Math.min(99999, Number(input.reorder) || 0)) };
  if (input.applyCost && hpp > 0) row.cost = hpp;
  const supabase = await createClient();
  const { error } = await supabase.from("shop_products").update(row).eq("id", prod.id).eq("shop_id", ctx.shop.id);
  if (error) return { error: clean(error.message) };
  refresh(["/bisnis/produk"]);
  return { message: lines.length ? `Resep tersimpan ✓ HPP Rp${hpp.toLocaleString("id-ID")}/pcs.` : "Resep dikosongkan.", hpp };
}

// =====================================================================
// Produksi
// =====================================================================
export async function createProduction(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await stockCtx();
  if (!ctx?.shop) return { error: "Khusus pemilik Plus atau operator stok." };
  const prod = ctx.products.find((p) => p.id === String(f.get("product_id")));
  if (!prod) return { error: "Pilih produk yang akan dibuat." };
  const qty = Number(String(f.get("qty") ?? "").replace(",", "."));
  if (!(qty > 0)) return { error: "Isi jumlah yang akan dibuat." };
  const mats = await getMaterials(ctx.shop.id);
  const hpp = recipeHpp(prod.recipe as Recipe, mats).hpp || Number(prod.cost ?? 0);
  const ws = String(f.get("workspace_id") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_productions")
    .insert({ shop_id: ctx.shop.id, owner_id: ctx.shop.owner_id, product_id: prod.id, product_name: prod.name, unit: prod.unit, qty_plan: qty, unit_cost: hpp, status: "plan", note: String(f.get("note") ?? "").trim().slice(0, 400) || null })
    .select("id")
    .single();
  if (error) return { error: clean(error.message) };
  if (UUID.test(ws) && data) {
    const t = await supabase.rpc("shop_production_to_task", { p_id: data.id, p_ws: ws, p_assignee: UUID.test(String(f.get("assignee") ?? "")) ? String(f.get("assignee")) : null, p_due: /^\d{4}-\d{2}-\d{2}$/.test(String(f.get("due") ?? "")) ? String(f.get("due")) : null });
    if (t.error) return { error: "Produksi tersimpan, tapi tugas belum dibuat: " + clean(t.error.message) };
    revalidatePath(`/tim/${ws}`);
  }
  refresh(["/today"]);
  return { message: UUID.test(ws) ? "Produksi dibuat ✓ Tugasnya sudah masuk ke Aktivitas produksi." : "Produksi dibuat ✓", refresh: true };
}

/** Usulan/rencana → tugas di Aktivitas produksi (pemilik bisnis atau pengelola Aktivitas). */
export async function productionToTask(f: FormData): Promise<{ error?: string; taskId?: string }> {
  if (isDemoMode) return { error: DEMO };
  const id = String(f.get("id") ?? "");
  const ws = String(f.get("workspace_id") ?? "");
  if (!UUID.test(id) || !UUID.test(ws)) return { error: "Pilih Aktivitas produksi." };
  const supabase = await createClient();
  const qty = Number(String(f.get("qty") ?? "").replace(",", "."));
  if (qty > 0) await supabase.from("shop_productions").update({ qty_plan: qty }).eq("id", id);
  const assignee = String(f.get("assignee") ?? "");
  const { data, error } = await supabase.rpc("shop_production_to_task", { p_id: id, p_ws: ws, p_assignee: UUID.test(assignee) ? assignee : null, p_due: /^\d{4}-\d{2}-\d{2}$/.test(String(f.get("due") ?? "")) ? String(f.get("due")) : null });
  if (error) return { error: clean(error.message) };
  refresh([`/tim/${ws}`, `/tim/${ws}/produksi`, "/today"]);
  return { taskId: String(data) };
}

export async function productionToTaskForm(_: FormState, f: FormData): Promise<FormState> {
  const r = await productionToTask(f);
  return r.error ? { error: r.error } : { message: "Tugas produksi dibuat ✓", refresh: true };
}

/**
 * Mulai produksi dari ruang produksi: satu atau beberapa barang jadi satu kartu (RPC SQL 163 mengecek haknya).
 * Sebelum SQL 163 dijalankan, satu barang tetap bisa lewat jalur lama.
 */
export async function startProduction(prev: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  let items: { id: string; qty: number }[] = [];
  try {
    items = (JSON.parse(String(f.get("items") ?? "[]")) as { id: unknown; qty: unknown }[]).map((x) => ({ id: String(x.id), qty: Number(x.qty) }));
  } catch {}
  if (!items.length || items.some((x) => !UUID.test(x.id))) return { error: "Pilih produk yang akan dibuat." };
  if (items.some((x) => !(x.qty > 0))) return { error: "Isi jumlah yang akan dibuat." };
  const team = f.get("team") === "1";
  const ws = String(f.get("workspace_id") ?? "");
  if (team && !UUID.test(ws)) return { error: "Pilih Aktivitas produksi." };
  const due = /^\d{4}-\d{2}-\d{2}$/.test(String(f.get("due") ?? "")) ? String(f.get("due")) : null;
  const note = String(f.get("note") ?? "").slice(0, 400) || null;
  const supabase = await createClient();
  const { error } = await supabase.rpc("shop_production_batch", { p_items: items, p_ws: UUID.test(ws) ? ws : null, p_self: team, p_title: String(f.get("title") ?? "").slice(0, 120) || null, p_due: due, p_note: note });
  if (error) {
    if (!/shop_production_batch|schema cache|batch_/i.test(error.message)) return { error: clean(error.message) };
    if (items.length > 1) return { error: "Beberapa barang dalam satu kartu aktif setelah SQL 163 dijalankan. Untuk sekarang, mulai satu per satu." };
    const one = new FormData();
    for (const [k, v] of f) one.set(k, v);
    one.set("product_id", items[0].id);
    one.set("qty", String(items[0].qty));
    if (!team) return createProduction(prev, one);
    const old = await supabase.rpc("ws_production_start", { p_ws: ws, p_product: items[0].id, p_qty: items[0].qty, p_due: due, p_note: note });
    if (old.error) return { error: clean(old.error.message) };
  }
  refresh([...(UUID.test(ws) ? [`/tim/${ws}`, `/tim/${ws}/produksi`] : []), "/today"]);
  return { message: "Produksi dimulai ✓ Kartunya sudah ada di atas.", refresh: true };
}

/** Satu tombol untuk satu kartu: catat jumlah jadi tiap barang. qty_<id> per barang. */
export async function finishProductionCard(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const rows = f.getAll("id").map(String).filter((id) => UUID.test(id)).slice(0, 30).map((id) => {
    const raw = String(f.get(`qty_${id}`) ?? "").trim().replace(",", ".");
    return { id, qty: raw === "" ? NaN : Number(raw) };
  });
  if (!rows.length) return { error: "Produksi tidak ditemukan." };
  if (rows.some((r) => !(r.qty >= 0))) return { error: "Isi jumlah jadi tiap barang (boleh 0 bila gagal)." };
  const supabase = await createClient();
  const note = String(f.get("note") ?? "").slice(0, 400) || null;
  const ws = String(f.get("workspace_id") ?? "");
  const task = String(f.get("task_id") ?? "");
  const paths = UUID.test(ws) ? [`/tim/${ws}`, `/tim/${ws}/produksi`, ...(UUID.test(task) ? [`/tim/${ws}/tugas/${task}`] : []), "/today"] : ["/today"];
  for (const [i, r] of rows.entries()) {
    const { error } = await supabase.rpc("shop_production_finish", { p_id: r.id, p_qty: r.qty, p_note: note });
    if (error) {
      refresh(paths);
      return { error: `${i ? `${i} barang sudah tercatat. Sisanya gagal: ` : ""}${clean(error.message)}`, refresh: i > 0 };
    }
  }
  refresh(paths);
  return { message: "Tercatat ✓ Stok sudah bertambah.", refresh: true };
}

export async function cancelProduction(f: FormData) {
  if (isDemoMode) return;
  const ctx = await stockCtx();
  if (!ctx?.shop) return;
  const supabase = await createClient();
  const ids = f.getAll("id").map(String).filter((id) => UUID.test(id)).slice(0, 30);
  await supabase.from("shop_productions").update({ status: "cancel" }).in("id", ids).eq("shop_id", ctx.shop.id).neq("status", "done");
  refresh();
}

// =====================================================================
// Legal & pajak
// =====================================================================
export async function saveLegal(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await ownerCtx();
  if (!ctx?.shop) return { error: "Khusus pemilik bisnis dengan paket Plus." };
  const form = String(f.get("legal_form") ?? "perorangan");
  const year = Number(f.get("legal_year")) || null;
  const rateRaw = String(f.get("tax_rate") ?? "").trim().replace(",", ".");
  const rate = rateRaw === "" ? null : Math.max(0, Math.min(50, Number(rateRaw) || 0));
  const supabase = await createClient();
  const { error } = await supabase
    .from("shops")
    .update({ legal_form: LEGAL_FORMS.some((x) => x.key === form) ? form : "perorangan", legal_year: year && year > 1950 && year < 2100 ? year : null, tax_rate: rate, updated_at: new Date().toISOString() })
    .eq("id", ctx.shop.id);
  if (error) return { error: clean(error.message) };
  refresh();
  return { message: "Tersimpan ✓ Perkiraan pajak diperbarui.", refresh: true };
}

export async function togglePermit(input: { key: string; done: boolean; no?: string }): Promise<{ error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await ownerCtx();
  if (!ctx?.shop) return { error: "Khusus pemilik bisnis dengan paket Plus." };
  const key = String(input.key).replace(/[^a-z]/g, "").slice(0, 20);
  if (!key) return { error: "Izin tidak dikenal." };
  const cur = ((ctx.shop as unknown as { permits?: Record<string, unknown> }).permits ?? {}) as Record<string, { done?: boolean; no?: string }>;
  const next = { ...cur, [key]: { done: !!input.done, no: String(input.no ?? cur[key]?.no ?? "").slice(0, 60) || undefined } };
  const supabase = await createClient();
  const { error } = await supabase.from("shops").update({ permits: next }).eq("id", ctx.shop.id);
  if (error) return { error: clean(error.message) };
  revalidatePath("/bisnis/legal");
  return {};
}

// =====================================================================
// Pembagian laba → transaksi Keuangan (1 klik, bisa diubah dulu)
// =====================================================================
export async function saveSplit(rows: SplitRow[]): Promise<{ error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await ownerCtx();
  if (!ctx?.shop) return { error: "Khusus pemilik bisnis dengan paket Plus." };
  const keys = new Set(DEFAULT_SPLIT.map((r) => r.key).concat("lain"));
  const clean2 = (rows ?? [])
    .filter((r) => keys.has(r.key))
    .map((r) => ({ key: r.key, label: String(r.label ?? "").trim().slice(0, 40) || "Pos", pct: Math.max(0, Math.min(100, Math.round((Number(r.pct) || 0) * 10) / 10)) }))
    .slice(0, 8);
  const supabase = await createClient();
  const { error } = await supabase.from("shops").update({ split: clean2 }).eq("id", ctx.shop.id);
  if (error) return { error: clean(error.message) };
  revalidatePath("/bisnis/laporan");
  return {};
}

export type SplitApply = { key: string; label: string; amount: number; target: string; dreamId?: string | null };

/**
 * Buat catatan Keuangan dari pembagian laba:
 * - target "keep": tetap di kas usaha (tidak dicatat).
 * - target "pay": langsung dibayarkan dari kas usaha (pengeluaran, mis. zakat/sedekah).
 * - target = id kantong pribadi: dipindah dari kas usaha sebagai "Gaji diri sendiri"; bila ada mimpi, ikut ditandai untuk mimpi itu.
 */
export async function applySplit(input: { from: string; rows: SplitApply[]; period: string }): Promise<{ error?: string; message?: string; count?: number }> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await ownerCtx();
  if (!ctx?.shop) return { error: "Khusus pemilik bisnis dengan paket Plus." };
  if ((ctx.shop as unknown as { managed_only?: boolean }).managed_only) return { error: "Bisnis ini Anda kelola untuk orang lain, jadi labanya bukan milik Anda. Catat gaji/bagi hasil Anda di Keuangan." };
  const [pockets, books] = await Promise.all([getPockets(), getBooks()]);
  const from = pockets.find((p) => p.id === input.from);
  const manages = (id?: string | null) => !id || books.some((b) => b.id === id && (b.role === "owner" || b.role === "manager"));
  if (!from || !manages(from.book_id)) return { error: "Pilih kas usaha asal uang." };
  const supabase = await createClient();
  const tag = `Bagi laba ${ctx.shop.name} ${input.period}`.slice(0, 80);
  let count = 0;
  for (const r of (input.rows ?? []).slice(0, 8)) {
    const amount = Math.round(Number(r.amount) || 0);
    if (amount <= 0 || r.target === "keep") continue;
    const label = String(r.label ?? "").slice(0, 40);
    if (r.target === "pay") {
      const { error } = await supabase.from("fin_transactions").insert({ kind: "out", wallet: from.wallet, pocket_id: from.id, category: from.wallet === "business" ? "donasi" : "sedekah", amount, note: `${label} · ${tag}`.slice(0, 200), source: "bisnis" });
      if (error) return { error: `Gagal mencatat ${label}: ${error.message}`, count };
      count++;
      continue;
    }
    const to = pockets.find((p) => p.id === r.target && !p.book_id && p.own !== false);
    if (!to) return { error: `Pilih kantong tujuan untuk ${label}.`, count };
    const row = from.wallet === "business" && to.wallet === "personal"
      ? { kind: "transfer", wallet: "business", to_wallet: "personal", pocket_id: from.id, to_pocket_id: to.id, category: "gaji_diri", amount, note: `${label} · ${tag}`.slice(0, 200), source: "bisnis" }
      : { kind: "transfer", wallet: from.wallet, to_wallet: to.wallet, pocket_id: from.id, to_pocket_id: to.id, category: "pindah", amount, note: `${label} · ${tag}`.slice(0, 200), source: "bisnis" };
    const { data: tx, error } = await supabase.from("fin_transactions").insert(row).select("id").single();
    if (error) return { error: `Gagal mencatat ${label}: ${error.message}`, count };
    count++;
    if (r.dreamId && UUID.test(r.dreamId)) {
      const { data: dream } = await supabase.from("dreams").select("id, saved_amount").eq("id", r.dreamId).maybeSingle();
      if (dream) {
        await supabase.from("fin_dream_funds").insert({ dream_id: dream.id, pocket_id: to.id, amount, kind: "save", tx_id: tx?.id ?? null });
        await supabase.from("dreams").update({ saved_amount: Number(dream.saved_amount) + amount }).eq("id", dream.id);
        revalidatePath(`/goals/${dream.id}`);
      }
    }
  }
  for (const p of ["/keuangan", "/keuangan/kantong", "/dashboard", "/goals", "/bisnis/laporan"]) revalidatePath(p);
  return { message: count ? `${count} catatan dibuat di Keuangan ✓ Bisa diubah atau dihapus di Riwayat.` : "Tidak ada yang perlu dicatat.", count };
}
