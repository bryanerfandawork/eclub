"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getAccount, isAdmin } from "@/lib/plans";
import { getPockets } from "@/lib/finance-server";
import { canShop, getMyShop, type ShopPerm } from "@/lib/shop-server";
import { memberIdFromQr } from "@/lib/member";
import { normWa } from "@/lib/shop";
import type { FormState } from "./auth";

const DEMO = "Mode demo: belum bisa disimpan.";
const NOT_READY = "Fitur ini aktif setelah SQL 098 dijalankan.";

function refresh() {
  for (const p of ["/bisnis", "/bisnis/kasir", "/bisnis/produk", "/bisnis/stok", "/bisnis/pelanggan", "/bisnis/laporan", "/bisnis/pesanan", "/bisnis/produksi", "/keuangan", "/keuangan/kantong", "/keuangan/tagihan", "/keuangan/ringkasan", "/keuangan/laporan", "/keuangan/kekayaan", "/dashboard", "/today"]) revalidatePath(p);
}
const NEED_132 = "Bayar nanti aktif setelah SQL 132 dijalankan.";
const isDay = (d?: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null);
const missing = (msg: string) => /does not exist|schema cache|Could not find/i.test(msg);

/** Bisnis yang sedang dibuka + boleh kerja: pemilik Plus/admin, atau operator dengan peran itu (SQL 098). */
async function work(perm: ShopPerm) {
  const ctx = await getMyShop();
  if (!ctx.shop) return null;
  if (ctx.access.owner) {
    const a = await getAccount();
    return a.plan === "plus" || isAdmin(a.role) ? ctx : null;
  }
  return canShop(ctx.access, perm) ? ctx : null;
}

export type PosMember = { member_id: string; name: string; member_no: string; tier: "free" | "plus" | "pro"; avatar_url: string | null; pct: number; since: string; customer_id: string | null; visits: number; total_spent: number };

/** Cari member untuk kasir: hasil pindai QR kartu, nomor member, atau username. */
export async function findPosMember(text: string): Promise<{ member?: PosMember; error?: string }> {
  if (isDemoMode) return { member: { member_id: "demo", name: "Member Demo", member_no: "26AB000001", tier: "plus", avatar_url: null, pct: 10, since: "2026-01-01", customer_id: null, visits: 0, total_spent: 0 } };
  const raw = String(text ?? "").trim().slice(0, 200);
  if (!raw) return { error: "Pindai QR kartu atau ketik nomor member / username." };
  const ctx = await work("kasir");
  if (!ctx?.shop) return { error: "Kasir khusus pemilik Plus atau operator kasir." };
  const supabase = await createClient();
  const isQr = /\/m\/|^\d{1,9}\.[\w-]{12}$/.test(raw);
  const id = isQr ? await memberIdFromQr(raw) : null;
  if (isQr && !id) return { error: "QR tidak dikenal. Pastikan yang dipindai Kartu Member EClub." };
  const { data, error } = await supabase.rpc("pos_member", { p_shop: ctx.shop.id, p_code: isQr ? null : raw, p_id: id });
  if (error) return { error: missing(error.message) ? NOT_READY : error.message };
  const r = (data ?? [])[0] as Record<string, unknown> | undefined;
  if (!r) return { error: "Member tidak ditemukan (atau itu akun Anda sendiri)." };
  return {
    member: {
      member_id: String(r.member_id),
      name: String(r.name ?? "Member EClub"),
      member_no: String(r.member_no ?? ""),
      tier: (String(r.tier ?? "free") as PosMember["tier"]) || "free",
      avatar_url: (r.avatar_url as string | null) ?? null,
      pct: Number(r.pct) || 0,
      since: String(r.since ?? ""),
      customer_id: (r.customer_id as string | null) ?? null,
      visits: Number(r.visits) || 0,
      total_spent: Number(r.total_spent) || 0,
    },
  };
}

export type CartLine = { id: string | null; name: string; price: number; qty: number };
export type PosResult = { ok?: boolean; error?: string; orderId?: string; code?: string; subtotal?: number; discountPct?: number; discount?: number; total?: number; recorded?: boolean; pocket?: string | null; /** Sisa yang belum dibayar pelanggan (bayar nanti / DP). */ left?: number; warn?: string };

/** Simpan transaksi kasir → stok berkurang, pelanggan tercatat, uang masuk ke kantong pilihan. */
export async function posCheckout(input: {
  items: CartLine[];
  customerId?: string | null;
  name?: string;
  wa?: string;
  memberId?: string | null;
  extra?: number;
  paid?: number | null;
  note?: string;
  pocketId?: string | null;
  /** Pelanggan bayar nanti atau baru DP: sisanya masuk Tagihan & Piutang buku usaha (SQL 132). */
  credit?: { down: number; due?: string | null } | null;
}): Promise<PosResult> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await work("kasir");
  if (!ctx?.shop) return { error: "Kasir khusus pemilik Plus atau operator kasir." };
  const items = (input.items ?? [])
    .map((i) => ({ id: i.id && /^[0-9a-f-]{36}$/.test(i.id) ? i.id : null, name: String(i.name ?? "").trim().slice(0, 80), price: Math.max(0, Math.round(Number(i.price) || 0)), qty: Math.max(0.01, Math.min(99999, Number(i.qty) || 1)) }))
    .filter((i) => i.name || i.id)
    .slice(0, 100);
  if (!items.length) return { error: "Keranjang masih kosong." };
  const supabase = await createClient();
  const owner = ctx.access.owner;
  const credit = input.credit ? { down: Math.max(0, Math.round(Number(input.credit.down) || 0)), due: isDay(input.credit.due) } : null;
  if (credit && !String(input.name ?? "").trim()) return { error: "Isi nama pelanggannya supaya tahu siapa yang harus ditagih." };
  // Pastikan SQL 132 sudah jalan sebelum transaksi disimpan, supaya tidak ada pesanan tanpa catatan piutang.
  if (credit && (await supabase.from("fin_book_debts").select("id").limit(1)).error) return { error: NEED_132 };
  const pockets = owner ? await getPockets() : [];
  const pocket = owner && input.pocketId ? pockets.find((p) => p.id === input.pocketId) : null;
  if (credit && owner && credit.down > 0 && !pocket?.book_id) return { error: "Uang muka harus masuk ke kantong buku usaha. Pilih kantongnya." };
  if (owner && input.pocketId && !pocket) return { error: "Kantong tidak ditemukan. Pilih lagi." };
  const { data, error } = await supabase.rpc("pos_checkout", {
    p_shop: ctx.shop.id,
    p_items: items,
    p_customer: input.customerId || null,
    p_name: String(input.name ?? "").trim().slice(0, 80),
    p_wa: normWa(String(input.wa ?? "")) ?? "",
    p_member: input.memberId && input.memberId !== "demo" ? input.memberId : null,
    p_extra: Math.max(0, Math.round(Number(input.extra) || 0)),
    p_paid: input.paid ? Math.max(0, Math.round(Number(input.paid))) : null,
    p_note: String(input.note ?? "").trim().slice(0, 400),
  });
  if (error) return { error: missing(error.message) ? NOT_READY : error.message.replace(/^.*?: /, "") };
  const r = (data ?? [])[0] as { order_id: string; order_code: string; subtotal: number; discount_pct: number; discount: number; total: number } | undefined;
  if (!r) return { error: "Transaksi belum tersimpan. Coba lagi." };
  let recorded = false;
  const names = items.map((i) => `${Number.isInteger(i.qty) ? i.qty : i.qty.toFixed(2)}x ${i.name || "item"}`).join(", ");
  if (credit && Number(r.total) > 0) {
    const down = credit.down < Number(r.total) ? credit.down : 0;
    const { error: e2 } = await supabase.rpc("shop_order_credit", { p_order: r.order_id, p_down: down, p_pocket: owner && down > 0 ? pocket?.id ?? null : null, p_due: credit.due });
    refresh();
    const base = { ok: true, orderId: r.order_id, code: r.order_code, subtotal: Number(r.subtotal), discountPct: Number(r.discount_pct), discount: Number(r.discount), total: Number(r.total) };
    if (e2) return { ...base, recorded: false, pocket: null, warn: `Transaksi tersimpan, tapi piutangnya belum tercatat: ${e2.message}. Catat lewat Tagihan & Piutang.` };
    return { ...base, recorded: down > 0, pocket: pocket?.name ?? null, left: Number(r.total) - down };
  }
  if (!owner && Number(r.total) > 0) {
    // Operator: uang masuk ke kantong bisnis pilihan pemilik, tanpa melihat saldo.
    const { data: tx } = await supabase.rpc("shop_fin_record", { p_shop: ctx.shop.id, p_kind: "in", p_amount: Number(r.total), p_note: `Kasir #${r.order_code}: ${names}`.slice(0, 200), p_category: "penjualan" });
    if (tx) {
      recorded = true;
      await supabase.from("shop_orders").update({ tx_id: tx, pocket_id: ctx.shop.pocket_id }).eq("id", r.order_id);
    }
  } else if (pocket && Number(r.total) > 0) {
    const { data: tx } = await supabase
      .from("fin_transactions")
      .insert({ kind: "in", wallet: pocket.wallet, pocket_id: pocket.id, category: pocket.wallet === "business" ? "penjualan" : "sampingan", amount: Number(r.total), note: `Kasir #${r.order_code}: ${names}`.slice(0, 200), source: "kasir" })
      .select("id")
      .single();
    if (tx?.id) {
      recorded = true;
      await supabase.from("shop_orders").update({ tx_id: tx.id, pocket_id: pocket.id }).eq("id", r.order_id);
    }
  }
  refresh();
  return { ok: true, orderId: r.order_id, code: r.order_code, subtotal: Number(r.subtotal), discountPct: Number(r.discount_pct), discount: Number(r.discount), total: Number(r.total), recorded, pocket: pocket?.name ?? null };
}

/** Belanja stok: stok bertambah, modal rata-rata diperbarui, uang keluar dicatat sebagai "Bahan baku & stok". */
export async function restock(input: { items: { id: string; qty: number; cost: number }[]; pocketId?: string | null; note?: string; date?: string }): Promise<{ error?: string; message?: string }> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await work("stok");
  if (!ctx?.shop) return { error: "Stok khusus pemilik Plus atau operator stok." };
  const items = (input.items ?? []).filter((i) => i.id && Number(i.qty) > 0).map((i) => ({ id: i.id, qty: Number(i.qty), cost: Math.max(0, Math.round(Number(i.cost) || 0)) }));
  if (!items.length) return { error: "Isi jumlah barang yang dibeli." };
  const supabase = await createClient();
  const owner = ctx.access.owner;
  const pockets = owner ? await getPockets() : [];
  const pocket = owner && input.pocketId ? pockets.find((p) => p.id === input.pocketId) : null;
  const { data, error } = await supabase.rpc("shop_stock_in", { p_shop: ctx.shop.id, p_items: items, p_kind: "buy", p_note: String(input.note ?? "").slice(0, 200) });
  if (error) return { error: missing(error.message) ? NOT_READY : error.message.replace(/^.*?: /, "") };
  const r = (data ?? [])[0] as { total: number; move_ids: string[] } | undefined;
  const total = Number(r?.total ?? 0);
  if (!owner && total > 0 && input.pocketId === "bisnis") {
    const names = items.map((i) => `${i.qty}x ${ctx.products.find((p) => p.id === i.id)?.name ?? "barang"}`).join(", ");
    const { data: tx } = await supabase.rpc("shop_fin_record", { p_shop: ctx.shop.id, p_kind: "out", p_amount: total, p_note: `Belanja stok${input.note ? ` (${input.note})` : ""}: ${names}`.slice(0, 200), p_category: "bahan" });
    refresh();
    return { message: tx ? "Stok bertambah ✓ Uang keluarnya tercatat di buku bisnis." : "Stok bertambah ✓" };
  }
  if (pocket && total > 0) {
    const { products } = ctx;
    const names = items.map((i) => `${i.qty}x ${products.find((p) => p.id === i.id)?.name ?? "barang"}`).join(", ");
    const row: Record<string, unknown> = {
      kind: "out",
      wallet: pocket.wallet,
      pocket_id: pocket.id,
      category: pocket.wallet === "business" ? "bahan" : "lain",
      amount: total,
      note: `Belanja stok${input.note ? ` (${input.note})` : ""}: ${names}`.slice(0, 200),
      source: "stok",
    };
    if (input.date && /^\d{4}-\d{2}-\d{2}$/.test(input.date)) row.tx_date = input.date;
    const { data: tx, error: e2 } = await supabase.from("fin_transactions").insert(row).select("id").single();
    if (e2) return { error: `Stok bertambah, tapi gagal mencatat ke Keuangan: ${e2.message}` };
    if (tx?.id && r?.move_ids?.length) await supabase.from("shop_stock_moves").update({ tx_id: tx.id }).in("id", r.move_ids);
  }
  refresh();
  return { message: pocket && total > 0 ? "Stok bertambah ✓ Uang keluarnya sudah tercatat di Keuangan." : "Stok bertambah ✓" };
}

export type BuyInput = {
  items: { id: string; qty: number; cost: number }[];
  materials: { id: string; qty: number; total: number }[];
  note?: string;
  date?: string;
  pocketId?: string | null;
  /** Bayar nanti: utangnya masuk Tagihan & Piutang buku usaha (SQL 132). Kosong = dibayar sekarang. */
  later?: { supplier: string; wa?: string; due?: string; down: number } | null;
};

/** Belanja stok produk dan/atau bahan baku. Bayar sekarang, bayar nanti, atau DP; semuanya satu kali simpan. */
export async function buyStock(input: BuyInput): Promise<{ error?: string; message?: string }> {
  const materials = (input.materials ?? []).filter((i) => i.id && Number(i.qty) > 0).map((i) => ({ id: i.id, qty: Number(i.qty), total: Math.max(0, Math.round(Number(i.total) || 0)) }));
  if (!input.later && !materials.length) return restock({ items: input.items, pocketId: input.pocketId, note: input.note, date: input.date });
  if (isDemoMode) return { error: DEMO };
  const ctx = await work("stok");
  if (!ctx?.shop) return { error: "Stok khusus pemilik Plus atau operator stok." };
  const items = (input.items ?? []).filter((i) => i.id && Number(i.qty) > 0).map((i) => ({ id: i.id, qty: Number(i.qty), cost: Math.max(0, Math.round(Number(i.cost) || 0)) }));
  if (!items.length && !materials.length) return { error: "Isi jumlah barang yang dibeli." };
  const later = input.later ? { ...input.later, supplier: String(input.later.supplier ?? "").trim().slice(0, 60), down: Math.max(0, Math.round(Number(input.later.down) || 0)) } : null;
  if (later && !later.supplier) return { error: "Isi nama supplier yang akan dibayar nanti." };
  const pocket = input.pocketId && input.pocketId !== "bisnis" ? input.pocketId : null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_buy", {
    p_shop: ctx.shop.id,
    p_items: items,
    p_materials: materials,
    p_note: String(input.note ?? "").trim().slice(0, 80),
    p_pay: later
      ? { mode: "later", supplier: later.supplier, wa: normWa(String(later.wa ?? "")) ?? "", due: isDay(later.due) ?? "", down: later.down, pocket: later.down > 0 ? pocket : null, date: isDay(input.date) }
      : { mode: input.pocketId ? "now" : "none", pocket, date: isDay(input.date) },
  });
  if (error) return { error: missing(error.message) ? "Belanja bahan dan bayar nanti aktif setelah SQL 132 dijalankan." : error.message };
  refresh();
  const r = (data ?? {}) as { left?: number; tx?: string };
  if (later) return { message: `Stok bertambah ✓ Utang ke ${later.supplier} Rp${Number(r.left ?? 0).toLocaleString("id-ID")} tercatat dan akan diingatkan.` };
  return { message: r.tx ? "Stok bertambah ✓ Uang keluarnya sudah tercatat di Keuangan." : "Stok bertambah ✓" };
}

/** Sesuaikan stok (hitung ulang / rusak / hilang). Tidak mengubah uang. */
export async function adjustStock(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const id = String(f.get("id") ?? "");
  const real = Number(String(f.get("real") ?? "").replace(",", "."));
  if (!id || !Number.isFinite(real) || real < 0) return { error: "Isi jumlah stok yang benar." };
  const ctx = await work("stok");
  if (!ctx?.shop) return { error: "Stok khusus pemilik Plus atau operator stok." };
  const p = ctx.products.find((x) => x.id === id);
  if (!p) return { error: "Produk tidak ditemukan." };
  const diff = Math.round((real - Number(p.stock ?? 0)) * 100) / 100;
  if (diff === 0 && p.track_stock) return { message: "Stok sudah sesuai ✓" };
  const supabase = await createClient();
  const note = String(f.get("note") ?? "").trim().slice(0, 200) || "Hitung ulang stok";
  if (diff === 0) {
    await supabase.from("shop_products").update({ track_stock: true }).eq("id", id);
  } else {
    const { error } = await supabase.rpc("shop_stock_in", { p_shop: ctx.shop.id, p_items: [{ id, qty: diff }], p_kind: "adjust", p_note: note });
    if (error) return { error: missing(error.message) ? NOT_READY : error.message.replace(/^.*?: /, "") };
  }
  refresh();
  return { message: "Stok disesuaikan ✓" };
}

/** Simpan / ubah pelanggan. */
export async function saveCustomer(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ctx = await work("kasir");
  const shop = ctx?.shop;
  if (!shop) return { error: "Buat usaha dulu." };
  const name = String(f.get("name") ?? "").trim().slice(0, 80);
  if (!name) return { error: "Isi nama pelanggan." };
  const row = { shop_id: shop.id, owner_id: shop.owner_id, name, wa: normWa(String(f.get("wa") ?? "")) || null, note: String(f.get("note") ?? "").trim().slice(0, 400) || null };
  const id = String(f.get("id") ?? "");
  const supabase = await createClient();
  const { error } = id ? await supabase.from("shop_customers").update(row).eq("id", id) : await supabase.from("shop_customers").insert(row);
  if (error) return { error: missing(error.message) ? NOT_READY : /duplicate|unique/i.test(error.message) ? "Nomor WhatsApp ini sudah ada di daftar pelanggan." : error.message };
  refresh();
  return { message: id ? "Pelanggan diperbarui ✓" : "Pelanggan ditambahkan ✓" };
}

export async function deleteCustomer(f: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.from("shop_customers").delete().eq("id", String(f.get("id")));
  refresh();
}

/** Batalkan transaksi yang sudah selesai (salah input di Kasir, retur): stok kembali, catatan uang dihapus. */
export async function voidOrder(f: FormData) {
  if (isDemoMode) return;
  // Membatalkan transaksi selesai (menghapus catatan uang) hanya oleh pemilik.
  if (!(await getMyShop()).access.owner) return;
  const id = String(f.get("id") ?? "");
  const supabase = await createClient();
  // SQL 135: stok kembali dan semua pembayaran (termasuk yang dibagi dua cara) dihapus dalam satu langkah.
  const done = await supabase.rpc("shop_order_void", { p_order: id });
  if (!done.error || !missing(done.error.message)) {
    if (done.error) console.error("shop_order_void", done.error.message);
    refresh();
    revalidatePath(`/bisnis/pesanan/${id}`);
    return;
  }
  const { data: o } = await supabase.from("shop_orders").select("id, status, tx_id, customer_id, total").eq("id", id).maybeSingle();
  if (!o || o.status !== "done") return;
  await supabase.rpc("shop_stock_back", { p_order: id });
  if (o.tx_id) await supabase.from("fin_transactions").delete().eq("id", o.tx_id);
  await supabase.from("shop_orders").update({ status: "cancel", tx_id: null, done_at: null, updated_at: new Date().toISOString() }).eq("id", id);
  if (o.customer_id) {
    const { data: c } = await supabase.from("shop_customers").select("visits, total_spent").eq("id", o.customer_id).maybeSingle();
    if (c) await supabase.from("shop_customers").update({ visits: Math.max(0, Number(c.visits) - 1), total_spent: Math.max(0, Number(c.total_spent) - Number(o.total)) }).eq("id", o.customer_id);
  }
  refresh();
  revalidatePath(`/bisnis/pesanan/${id}`);
}

// ---------------------------------------------------------------------------
// Operator bisnis (SQL 098): pemilik Plus menunjuk karyawan (boleh akun gratis).
// ---------------------------------------------------------------------------
const OP_NOT_READY = "Fitur operator aktif setelah SQL 098 dijalankan.";

export async function saveOperator(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const { shop, access } = await getMyShop();
  if (!shop || !access.owner) return { error: "Hanya pemilik bisnis yang bisa mengatur operator." };
  const username = String(f.get("username") ?? "").trim().replace(/^@/, "").slice(0, 30);
  if (!username) return { error: "Isi username EClub karyawan Anda." };
  const roles = f.getAll("roles").map(String).filter((r) => ["kasir", "stok", "laporan", "gaji"].includes(r));
  if (!roles.length) return { error: "Pilih minimal satu peran." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_operator_set", { p_shop: shop.id, p_username: username, p_roles: roles });
  if (error) return { error: missing(error.message) ? OP_NOT_READY : error.message.replace(/^.*?: /, "") };
  revalidatePath("/bisnis/tim");
  return { message: `${String(data ?? "Operator")} sekarang operator ${shop.name} ✓` };
}

export async function removeOperator(f: FormData) {
  if (isDemoMode) return;
  const { shop, access } = await getMyShop();
  if (!shop || !access.owner) return;
  const supabase = await createClient();
  await supabase.from("shop_operators").delete().eq("shop_id", shop.id).eq("user_id", String(f.get("user_id") ?? ""));
  revalidatePath("/bisnis/tim");
}
