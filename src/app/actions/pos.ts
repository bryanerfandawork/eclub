"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { cleanPick } from "@/lib/bundles";
import { getMyShop } from "@/lib/shop-server";
import { ITEM_NOTE_MAX, normWa, type OrderItem } from "@/lib/shop";
import type { PosSettings } from "@/lib/shift";
import type { CartLine } from "./bisnis";

const UUID = /^[0-9a-f-]{36}$/;
const isDay = (d?: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null);
const DEMO = "Mode demo: belum bisa disimpan.";
const say = (m: string, sql = 135) => (/does not exist|schema cache|Could not find/i.test(m) ? `Bagian ini aktif setelah SQL ${sql} dijalankan.` : m);
const amt = (n: unknown) => Math.max(0, Math.min(99_999_999_999, Math.round(Number(n) || 0)));

export type Pay = { method: string; amount: number; /** Hanya pemilik: ganti kantong untuk transaksi ini. */ pocket?: string | null };
export type SaleBrief = {
  order_id: string;
  code: string;
  status: string;
  subtotal: number;
  discount_pct: number;
  discount: number;
  extra: number;
  total: number;
  items: OrderItem[];
  paid: number | null;
  cashier: string | null;
  shift: string | null;
  at: string;
  member_no: string | null;
  name: string;
  wa: string | null;
  left: number;
  pays: { name: string; kind: string; amount: number; stage: string; recorded: boolean }[];
  /** Uang yang belum tercatat di Keuangan karena cara bayarnya belum punya kantong. */
  unrecorded?: number;
  dup?: boolean;
};
export type SaleResult = { sale?: SaleBrief; error?: string };

function refresh(order?: string) {
  for (const p of ["/bisnis", "/bisnis/kasir", "/bisnis/stok", "/bisnis/pelanggan", "/bisnis/laporan", "/bisnis/pesanan", "/bisnis/shift", "/bisnis/produksi", "/shift", "/keuangan", "/keuangan/kantong", "/keuangan/tagihan", "/keuangan/ringkasan", "/today"]) revalidatePath(p);
  if (order) revalidatePath(`/bisnis/pesanan/${order}`);
}
const cleanPays = (pays: Pay[] | undefined) => (pays ?? []).filter((p) => UUID.test(p.method) && amt(p.amount) > 0).slice(0, 5).map((p) => ({ method: p.method, amount: amt(p.amount), ...(p.pocket && UUID.test(p.pocket) ? { pocket: p.pocket } : {}) }));

/** Simpan penjualan: stok, pelanggan, uang, piutang, dan shift tercatat sekaligus (atau batal semua). */
export async function sell(input: {
  ref: string;
  mode: "counter" | "wa";
  items: CartLine[];
  customerId?: string | null;
  memberId?: string | null;
  name?: string;
  wa?: string;
  address?: string;
  note?: string;
  extra?: number;
  given?: number | null;
  pays: Pay[];
  credit?: { due?: string | null } | null;
}): Promise<SaleResult> {
  if (isDemoMode) return { error: DEMO };
  const { shop } = await getMyShop();
  if (!shop) return { error: "Bisnis tidak ditemukan." };
  if (!String(input.name ?? "").trim()) return { error: "Isi nama pelanggannya dulu." };
  if (!normWa(String(input.wa ?? ""))) return { error: "Isi nomor HP pelanggan yang benar. Contoh: 081234567890" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("pos_sale", {
    p_shop: shop.id,
    p: {
      ref: String(input.ref ?? "").slice(0, 60),
      mode: input.mode === "wa" ? "wa" : "counter",
      items: (input.items ?? []).slice(0, 100).map((i) => ({ id: i.id && UUID.test(i.id) ? i.id : null, name: String(i.name ?? "").trim().slice(0, 80), price: amt(i.price), qty: Math.max(0.01, Math.min(99999, Number(i.qty) || 1)), note: String(i.note ?? "").trim().slice(0, ITEM_NOTE_MAX) , ...cleanPick(i.pick) })),
      customer: input.customerId && UUID.test(input.customerId) ? input.customerId : null,
      member: input.memberId && UUID.test(input.memberId) ? input.memberId : null,
      name: String(input.name ?? "").trim().slice(0, 80),
      wa: normWa(String(input.wa ?? "")) ?? "",
      address: String(input.address ?? "").slice(0, 400),
      note: String(input.note ?? "").slice(0, 400),
      extra: amt(input.extra),
      given: input.given ? amt(input.given) : null,
      pays: cleanPays(input.pays),
      credit: input.credit ? { due: isDay(input.credit.due) } : null,
    },
  });
  if (error) return { error: say(error.message) };
  refresh();
  return { sale: data as SaleBrief };
}

/** Jumlah transaksi lain milik pelanggan yang sama (SQL 159). */
export async function sameBuyer(id: string): Promise<number> {
  if (isDemoMode || !UUID.test(id)) return 0;
  const supabase = await createClient();
  const { data } = await supabase.rpc("shop_order_same_buyer", { p_order: id });
  return Number(data ?? 0);
}

/** Betulkan nama / nomor pelanggan dari satu pesanan, juga yang sudah selesai. dup = nomornya milik pelanggan lain, perlu ditanya dulu. */
export async function fixBuyer(id: string, x: { name: string; wa: string; all: boolean; merge: boolean }): Promise<{ ok?: boolean; name?: string; wa?: string; dup?: { name: string; visits: number }; error?: string }> {
  if (isDemoMode) return { error: DEMO };
  if (!UUID.test(id)) return { error: "Pesanan tidak ditemukan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_order_buyer_fix", { p_order: id, p_name: String(x.name ?? "").slice(0, 80), p_wa: normWa(String(x.wa ?? "")) ?? "", p_all: x.all !== false, p_merge: x.merge === true });
  if (error) return { error: /does not exist|schema cache|Could not find/i.test(error.message) ? "Bagian ini aktif setelah SQL 159 dijalankan." : say(error.message) };
  const r = data as { ok?: boolean; name?: string; wa?: string; dup?: { name: string; visits: number } };
  if (r.ok) refresh(id);
  return r;
}

/** Pesanan online selesai: terima uangnya lewat cara bayar yang dipilih. */
export async function finishOrder(id: string, input: { pays: Pay[]; credit?: { due?: string | null } | null; date?: string | null }): Promise<SaleResult> {
  if (isDemoMode) return { error: DEMO };
  if (!UUID.test(id)) return { error: "Pesanan tidak ditemukan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_order_finish", { p_order: id, p: { pays: cleanPays(input.pays), credit: input.credit ? { due: isDay(input.credit.due) } : null, date: isDay(input.date) } });
  if (error) return { error: say(error.message) };
  refresh(id);
  return { sale: data as SaleBrief };
}

/** Pelanggan melunasi pesanan bayar nanti / DP. */
export async function settleOrder(id: string, pays: Pay[], date?: string | null): Promise<{ left?: number; error?: string }> {
  if (isDemoMode) return { error: DEMO };
  if (!UUID.test(id)) return { error: "Pesanan tidak ditemukan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_order_settle", { p_order: id, p_pays: cleanPays(pays), p_date: isDay(date) });
  if (error) return { error: say(error.message) };
  refresh(id);
  return { left: Number(data ?? 0) };
}

export async function saveMethod(input: { id?: string | null; name: string; kind: string; pocket: string; info: string; active?: boolean }): Promise<{ ok?: boolean; error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const { shop, access } = await getMyShop();
  if (!shop || !access.owner) return { error: "Hanya pemilik bisnis yang bisa mengatur cara bayar." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("shop_pay_method_save", { p_shop: shop.id, p_id: input.id && UUID.test(input.id) ? input.id : null, p: { name: input.name, kind: input.kind, pocket: UUID.test(input.pocket) ? input.pocket : "", info: input.info, active: input.active !== false } });
  if (error) return { error: say(error.message) };
  revalidatePath("/bisnis/kasir");
  revalidatePath("/bisnis/shift");
  revalidatePath("/bisnis/kasir/pengaturan");
  return { ok: true };
}

export async function savePosSettings(input: PosSettings): Promise<{ ok?: boolean; error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const { shop, access } = await getMyShop();
  if (!shop || !access.owner) return { error: "Hanya pemilik bisnis yang bisa mengatur Kasir." };
  const supabase = await createClient();
  // Hanya isian yang dikirim yang berubah; lainnya tetap.
  const pos: PosSettings = { ...(shop.pos ?? {}) };
  const line = (x: unknown, n: number) => String(x ?? "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
  if (input.paper !== undefined) pos.paper = input.paper === 80 ? 80 : 58;
  if (input.shift_grace !== undefined) pos.shift_grace = Math.max(0, Math.min(60, Math.round(Number(input.shift_grace) || 0)));
  for (const k of ["require_shift", "logo", "show_address", "show_wa", "show_cashier", "show_buyer"] as const) if (input[k] !== undefined) pos[k] = input[k] !== false;
  for (const [k, n] of [["footer", 200], ["info", 300], ["name", 60], ["tagline", 80], ["address", 200]] as const) if (input[k] !== undefined) pos[k] = line(input[k], n);
  if (input.logo_size !== undefined) pos.logo_size = input.logo_size === "s" || input.logo_size === "l" ? input.logo_size : "m";
  if (input.logo_look !== undefined) pos.logo_look = input.logo_look === "full" ? "full" : "clean";
  if (input.style !== undefined) pos.style = input.style === "tegas" || input.style === "polos" ? input.style : "rapi";
  if (input.name_size !== undefined) pos.name_size = input.name_size === "m" ? "m" : "l";
  const { error } = await supabase.from("shops").update({ pos }).eq("id", shop.id);
  if (error) return { error: say(error.message) };
  revalidatePath("/bisnis/kasir");
  revalidatePath("/bisnis/kasir/pengaturan");
  return { ok: true };
}

/** Ajukan ubah / batal transaksi (SQL 136). Atasan = langsung berlaku, kasir = menunggu ACC. */
export async function askChange(id: string, input: { kind: "edit" | "void"; reason: string; items?: CartLine[]; extra?: number; pays?: Pay[] }): Promise<{ status?: "approved" | "pending"; error?: string }> {
  if (isDemoMode) return { error: DEMO };
  if (!UUID.test(id)) return { error: "Transaksi tidak ditemukan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_order_ask", {
    p_order: id,
    p: {
      kind: input.kind === "edit" ? "edit" : "void",
      reason: String(input.reason ?? "").trim().slice(0, 300),
      ...(input.kind === "edit" ? { items: (input.items ?? []).slice(0, 100).map((i) => ({ id: i.id && UUID.test(i.id) ? i.id : null, name: String(i.name ?? "").trim().slice(0, 80), price: amt(i.price), qty: Math.max(0.01, Math.min(99999, Number(i.qty) || 1)), note: String(i.note ?? "").trim().slice(0, ITEM_NOTE_MAX) , ...cleanPick(i.pick) })), extra: amt(input.extra), pays: cleanPays(input.pays) } : {}),
    },
  });
  if (error) return { error: say(error.message, 136) };
  refresh(id);
  return { status: data as "approved" | "pending" };
}

export async function decideChange(req: string, ok: boolean, reply: string, order?: string | null): Promise<{ error?: string }> {
  if (isDemoMode) return { error: DEMO };
  if (!UUID.test(req)) return { error: "Permintaan tidak ditemukan." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("shop_order_decide", { p_req: req, p_ok: ok, p_reply: String(reply ?? "").trim().slice(0, 300) });
  if (error) return { error: say(error.message, 136) };
  refresh(order ?? undefined);
  return {};
}

/** Uang penjualan yang tadinya belum punya kantong: catat ke Keuangan sekarang. */
export async function recordPending(): Promise<{ n?: number; left?: number; error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const { shop, access } = await getMyShop();
  if (!shop || !access.owner) return { error: "Hanya pemilik yang bisa mencatatnya ke Keuangan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_money_catchup", { p_shop: shop.id });
  if (error) return { error: say(error.message, 136) };
  refresh();
  const r = data as { n: number; left: number };
  return { n: Number(r.n), left: Number(r.left) };
}
