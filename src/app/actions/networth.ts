"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { getBooks, getPockets } from "@/lib/finance-server";
import { getCapital } from "@/lib/networth-server";
import { getMe } from "@/lib/me";
import { KINDS, type AssetKind } from "@/lib/networth";
import type { FormState } from "./auth";

const DEMO: FormState = { error: "Mode demo: belum bisa disimpan." };
const NEED_SQL = "Fitur ini aktif setelah SQL 032 dijalankan.";
const money = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/[^\d]/g, "")) || 0;
const num = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").trim().replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const sqlErr = (m: string) => (/relation|schema cache|function|column/i.test(m) ? NEED_SQL : m);

function refresh() {
  for (const p of ["/keuangan", "/keuangan/klaim", "/keuangan/kekayaan", "/keuangan/tagihan", "/keuangan/ringkasan", "/keuangan/laporan", "/dashboard", "/today"]) revalidatePath(p);
}

/** Kantong pribadi milik saya (aset & investasi dicatat di keuangan Pribadi). */
async function personalPocket(id: string) {
  return (await getPockets()).find((p) => p.id === id && !p.book_id && p.own !== false && p.wallet === "personal");
}

// ---------------------------------------------------------------- Talangan
export async function repayAdvance(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const supabase = await createClient();
  const amount = money(fd.get("amount"));
  if (!amount) return { error: "Isi nominalnya dulu." };
  const { error } = await supabase.rpc("fin_advance_repay", { p_book: String(fd.get("book_id")), p_from: String(fd.get("from")), p_to: String(fd.get("to")), p_amount: amount });
  if (error) return { error: sqlErr(error.message) };
  refresh();
  return { message: "Uang Anda dikembalikan ✓" };
}

/** Pindah dana / modal lama dijadikan pinjaman (SQL 114), atau pindah dana dijadikan modal. Saldo tidak berubah. */
export async function markTransfer(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const ids = fd.getAll("tx").map(String).filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 300);
  const loan = fd.get("to") !== "capital";
  if (!ids.length) return { error: "Centang dulu catatannya." };
  const supabase = await createClient();
  if (!loan) {
    const me = await getMe();
    const { data, error } = await supabase.from("fin_transactions").update({ category: "tambah_modal" }).in("id", ids).eq("user_id", me.user?.id ?? "").eq("kind", "transfer").eq("category", "pindah").eq("wallet", "personal").eq("to_wallet", "business").select("id");
    if (error || !data?.length) return { error: "Belum ada yang berubah. Modal hanya untuk uang pribadi Anda yang masuk ke kas usaha." };
    refresh();
    return { message: `${data.length} catatan sekarang menjadi modal ✓` };
  }
  let ok = 0;
  let fail = "";
  for (const id of ids) {
    const { error } = await supabase.rpc("fin_transfer_to_loan", { p_tx: id });
    if (!error) ok++;
    else fail = /function|schema cache/i.test(error.message) ? "Fitur ini aktif setelah SQL 114 dijalankan." : error.message;
    if (error && !ok) break;
  }
  if (ok) refresh();
  if (fail) return { error: ok ? `${ok} berhasil, sisanya gagal: ${fail}` : fail };
  return { message: `${ok} catatan sekarang menjadi pinjaman ✓` };
}

/** Kembalikan modal: uang pindah dari kas usaha ke kantong pribadi pemberi modal. Bukan biaya usaha, bukan pemasukan pribadi. */
export async function returnCapital(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const amount = money(fd.get("amount"));
  const bookId = String(fd.get("book_id") ?? "");
  if (!amount) return { error: "Isi nominalnya dulu." };
  const [books, pockets, capital] = await Promise.all([getBooks(), getPockets(), getCapital()]);
  const book = books.find((b) => b.id === bookId && b.kind === "business" && b.status === "active");
  if (!book || !["owner", "manager"].includes(book.role)) return { error: "Hanya pemilik/pengelola buku yang bisa mengembalikan modal." };
  const left = capital.get(bookId) ?? 0;
  if (amount > left) return { error: `Melebihi modal Anda di usaha ini (Rp${left.toLocaleString("id-ID")}).` };
  const from = pockets.find((p) => p.id === String(fd.get("from")) && p.book_id === bookId);
  if (!from) return { error: "Pilih kantong usaha." };
  const to = await personalPocket(String(fd.get("to")));
  if (!to) return { error: "Pilih kantong pribadi Anda." };
  const supabase = await createClient();
  const { error } = await supabase.from("fin_transactions").insert({ kind: "transfer", wallet: "business", to_wallet: "personal", pocket_id: from.id, to_pocket_id: to.id, category: "modal_kembali", amount, note: "Modal dikembalikan" });
  if (error) return { error: /kantong|buku/i.test(error.message) ? error.message : "Gagal menyimpan. Coba lagi." };
  refresh();
  return { message: "Modal dikembalikan ✓" };
}

export async function advanceToCapital(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const supabase = await createClient();
  const amount = money(fd.get("amount"));
  if (!amount) return { error: "Isi nominalnya dulu." };
  const { error } = await supabase.rpc("fin_advance_capital", { p_book: String(fd.get("book_id")), p_amount: amount });
  if (error) return { error: sqlErr(error.message) };
  refresh();
  return { message: "Dicatat sebagai tambahan modal ✓" };
}

// ---------------------------------------------------------------- Uang usaha di kantong pribadi (SQL 071)
const holdErr = (m: string) => (/fin_hold|function|schema cache/i.test(m) ? "Fitur ini aktif setelah SQL 071 dijalankan." : m);

export async function depositHold(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const supabase = await createClient();
  const amount = money(fd.get("amount"));
  if (!amount) return { error: "Isi nominalnya dulu." };
  const { error } = await supabase.rpc("fin_hold_deposit", { p_book: String(fd.get("book_id")), p_from: String(fd.get("from")), p_to: String(fd.get("to")), p_amount: amount });
  if (error) return { error: holdErr(error.message) };
  refresh();
  return { message: "Sudah disetor ke usaha ✓" };
}

export async function drawHold(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const supabase = await createClient();
  const amount = money(fd.get("amount"));
  if (!amount) return { error: "Isi nominalnya dulu." };
  const { error } = await supabase.rpc("fin_hold_draw", { p_book: String(fd.get("book_id")), p_amount: amount });
  if (error) return { error: holdErr(error.message) };
  refresh();
  return { message: "Dicatat sudah diambil ✓" };
}

// ---------------------------------------------------------------- Aset & investasi
export async function addAsset(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const kind = String(fd.get("kind")) as AssetKind;
  const info = KINDS[kind];
  if (!info) return { error: "Pilih jenisnya." };
  const debt = info.group === "debt";
  const name = String(fd.get("name") ?? "").trim().slice(0, 60) || info.label;
  const amount = money(fd.get("amount"));
  if (!amount) return { error: debt ? "Isi sisa utangnya." : "Isi nilainya." };
  const qty = info.qty ? num(fd.get("quantity")) : 0;
  const mode = String(fd.get("mode") ?? "have"); // have = sudah punya, buy = beli sekarang dari kantong
  const supabase = await createClient();
  const limit = await getLimit("fin_assets");
  if (limit !== null) {
    const { count, error } = await supabase.from("fin_assets").select("id", { count: "exact", head: true }).eq("status", "active").eq("side", "asset").neq("kind", "receivable");
    if (error) return { error: NEED_SQL };
    if ((count ?? 0) >= limit) return { error: limit === 0 ? "Catat aset & investasi khusus member Plus. Upgrade atau coba Trial Plus untuk membukanya." : `Paket gratis bisa mencatat ${limit} aset/investasi. Upgrade ke Plus untuk mencatat semuanya dan melihat harga terkini.` };
  }
  const pocket = mode === "buy" ? await personalPocket(String(fd.get("pocket_id") ?? "")) : null;
  if (mode === "buy" && !pocket) return { error: "Pilih kantong pribadi asal uangnya." };
  const costIn = money(fd.get("cost"));
  const cost = debt ? 0 : mode === "buy" ? amount : costIn || amount;
  const ticker = String(fd.get("ticker") ?? "").trim().slice(0, 40) || (kind === "stock" ? name.toUpperCase().slice(0, 4) : null);
  const maturity = String(fd.get("maturity_date") ?? "");
  const rate = num(fd.get("rate"));
  const { data: a, error } = await supabase
    .from("fin_assets")
    .insert({
      side: debt ? "debt" : "asset",
      kind,
      name,
      quantity: qty || null,
      unit: qty ? info.unit : null,
      ticker: kind === "stock" || kind === "crypto" ? ticker : null,
      cost,
      value: amount,
      rate: rate || null,
      maturity_date: /^\d{4}-\d{2}-\d{2}$/.test(maturity) ? maturity : null,
    })
    .select("id")
    .single();
  if (error || !a) return { error: sqlErr(error?.message ?? "Gagal menyimpan.") };
  let txId: string | null = null;
  if (pocket) {
    const row = debt
      ? { kind: "in", wallet: "personal", pocket_id: pocket.id, category: "utang_masuk", amount, note: name }
      : { kind: "out", wallet: "personal", pocket_id: pocket.id, category: "aset_beli", amount, note: name };
    const { data: tx } = await supabase.from("fin_transactions").insert(row).select("id").single();
    txId = tx?.id ?? null;
  }
  await supabase.from("fin_asset_events").insert({ asset_id: a.id, kind: debt && pocket ? "borrow" : pocket ? "buy" : "open", amount, quantity: qty || null, tx_id: txId });
  refresh();
  return { message: "Tersimpan ✓" };
}

async function loadAsset(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("fin_assets").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  return { supabase, a: { ...data, cost: Number(data.cost), value: Number(data.value), quantity: data.quantity == null ? null : Number(data.quantity) } as { id: string; kind: AssetKind; side: string; name: string; cost: number; value: number; quantity: number | null } };
}

/** Perbarui nilai: harga per unit (emas/saham/reksa dana) atau nilai total. */
export async function updateAssetValue(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const r = await loadAsset(String(fd.get("id")));
  if (!r) return { error: "Data tidak ditemukan." };
  const { supabase, a } = r;
  const price = money(fd.get("price"));
  const total = money(fd.get("value"));
  const value = price && a.quantity ? Math.round(price * a.quantity) : total;
  if (!value && a.side !== "debt") return { error: "Isi harga atau nilai terbarunya." };
  await supabase.from("fin_assets").update({ value, value_at: new Date().toISOString(), status: a.side === "debt" && !value ? "closed" : "active" }).eq("id", a.id);
  await supabase.from("fin_asset_events").insert({ asset_id: a.id, kind: "value", amount: value });
  refresh();
  return { message: "Nilai diperbarui ✓" };
}

/** Tambah (beli lagi) investasi, atau bayar cicilan utang. */
export async function topUpAsset(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const r = await loadAsset(String(fd.get("id")));
  if (!r) return { error: "Data tidak ditemukan." };
  const { supabase, a } = r;
  const amount = money(fd.get("amount"));
  if (!amount) return { error: "Isi nominalnya dulu." };
  const pocketId = String(fd.get("pocket_id") ?? "");
  const pocket = pocketId ? await personalPocket(pocketId) : null;
  if (pocketId && !pocket) return { error: "Pilih kantong pribadi." };
  if (a.side === "debt") {
    if (!pocket) return { error: "Pilih kantong yang dipakai membayar." };
    const { data: tx } = await supabase.from("fin_transactions").insert({ kind: "out", wallet: "personal", pocket_id: pocket.id, category: "cicilan", amount, note: a.name }).select("id").single();
    const left = Math.max(0, a.value - amount);
    await supabase.from("fin_assets").update({ value: left, value_at: new Date().toISOString(), status: left ? "active" : "closed" }).eq("id", a.id);
    await supabase.from("fin_asset_events").insert({ asset_id: a.id, kind: "pay", amount, tx_id: tx?.id ?? null });
    refresh();
    return { message: left ? "Cicilan tercatat ✓" : "Lunas! 🎉" };
  }
  const qty = num(fd.get("quantity"));
  let txId: string | null = null;
  if (pocket) {
    const { data: tx } = await supabase.from("fin_transactions").insert({ kind: "out", wallet: "personal", pocket_id: pocket.id, category: "aset_beli", amount, note: a.name }).select("id").single();
    txId = tx?.id ?? null;
  }
  await supabase
    .from("fin_assets")
    .update({ cost: a.cost + amount, value: a.value + amount, quantity: a.quantity != null || qty ? (a.quantity ?? 0) + qty : null, value_at: new Date().toISOString() })
    .eq("id", a.id);
  await supabase.from("fin_asset_events").insert({ asset_id: a.id, kind: "buy", amount, quantity: qty || null, tx_id: txId });
  refresh();
  return { message: "Tersimpan ✓" };
}

/** Jual / cairkan. Selisih dari modal = untung (penghasilan pasif) atau rugi. */
export async function sellAsset(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const r = await loadAsset(String(fd.get("id")));
  if (!r) return { error: "Data tidak ditemukan." };
  const { supabase, a } = r;
  const proceeds = money(fd.get("amount"));
  if (!proceeds) return { error: "Isi uang yang Anda terima." };
  const pocket = await personalPocket(String(fd.get("pocket_id") ?? ""));
  if (!pocket) return { error: "Pilih kantong tujuan uangnya." };
  const all = !a.quantity || fd.get("all") === "1";
  const qty = all ? a.quantity ?? 0 : Math.min(num(fd.get("quantity")), a.quantity ?? 0);
  if (!all && !qty) return { error: "Isi jumlah yang dijual." };
  const share = all || !a.quantity ? 1 : qty / a.quantity;
  const costPart = Math.round(a.cost * share);
  const gain = proceeds - costPart;
  const principal = Math.min(proceeds, costPart);
  let txId: string | null = null;
  if (principal > 0) {
    const { data: tx } = await supabase.from("fin_transactions").insert({ kind: "in", wallet: "personal", pocket_id: pocket.id, category: "aset_jual", amount: principal, note: a.name }).select("id").single();
    txId = tx?.id ?? null;
  }
  if (gain > 0) {
    const { data: tx } = await supabase.from("fin_transactions").insert({ kind: "in", wallet: "personal", pocket_id: pocket.id, category: "investasi", amount: proceeds - principal, note: `Untung ${a.name}` }).select("id").single();
    txId = txId ?? tx?.id ?? null;
  }
  const left = 1 - share;
  await supabase
    .from("fin_assets")
    .update(
      left <= 0.0001
        ? { status: "closed", value: 0, cost: 0, quantity: a.quantity != null ? 0 : null }
        : { cost: a.cost - costPart, value: Math.round(a.value * left), quantity: (a.quantity ?? 0) - qty, value_at: new Date().toISOString() },
    )
    .eq("id", a.id);
  await supabase.from("fin_asset_events").insert({ asset_id: a.id, kind: "sell", amount: proceeds, quantity: qty || null, gain, tx_id: txId });
  refresh();
  return { message: gain >= 0 ? `Tercatat. Untung Rp${gain.toLocaleString("id-ID")} 🎉` : `Tercatat. Rugi Rp${Math.abs(gain).toLocaleString("id-ID")}` };
}

/** Hasil rutin: bunga deposito, dividen, sewa. Masuk sebagai penghasilan pasif. */
export async function assetIncome(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const r = await loadAsset(String(fd.get("id")));
  if (!r) return { error: "Data tidak ditemukan." };
  const { supabase, a } = r;
  const amount = money(fd.get("amount"));
  if (!amount) return { error: "Isi nominalnya dulu." };
  const pocket = await personalPocket(String(fd.get("pocket_id") ?? ""));
  if (!pocket) return { error: "Pilih kantong tujuan uangnya." };
  const { data: tx } = await supabase.from("fin_transactions").insert({ kind: "in", wallet: "personal", pocket_id: pocket.id, category: "investasi", amount, note: `Hasil ${a.name}` }).select("id").single();
  await supabase.from("fin_asset_events").insert({ asset_id: a.id, kind: "income", amount, tx_id: tx?.id ?? null });
  refresh();
  return { message: "Penghasilan pasif tercatat ✓" };
}

export async function deleteAsset(fd: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.from("fin_assets").delete().eq("id", String(fd.get("id")));
  refresh();
}

/**
 * Catat > Pengeluaran > Beli investasi: uang keluar dari kantong pribadi menjadi investasi
 * (bukan pengeluaran). Investasi dengan jenis & nama yang sama ditambahkan ke catatan yang sudah ada.
 */
export async function buyInvestmentFromCatat(fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const kind = String(fd.get("asset_kind") ?? "") as AssetKind;
  const info = KINDS[kind];
  if (!info || info.group !== "invest") return { error: "Pilih jenis investasinya." };
  const name = String(fd.get("asset_name") ?? "").trim().slice(0, 60) || info.label;
  const amount = money(fd.get("amount"));
  if (!amount) return { error: "Isi nominalnya dulu." };
  const pocket = await personalPocket(String(fd.get("pocket_id") ?? ""));
  if (!pocket) return { error: "Beli investasi dicatat dari kantong Pribadi. Pilih kantong pribadi Anda." };
  const qty = info.qty ? num(fd.get("asset_qty")) : 0;
  const supabase = await createClient();
  const { data: same, error: e0 } = await supabase.from("fin_assets").select("id, cost, value, quantity").eq("status", "active").eq("kind", kind).ilike("name", name).limit(1);
  if (e0) return { error: NEED_SQL };
  const date = String(fd.get("tx_date") ?? "");
  const { data: tx, error: e1 } = await supabase
    .from("fin_transactions")
    .insert({ kind: "out", wallet: "personal", pocket_id: pocket.id, category: "aset_beli", amount, note: name, ...(/^\d{4}-\d{2}-\d{2}$/.test(date) ? { tx_date: date } : {}) })
    .select("id")
    .single();
  if (e1 || !tx) return { error: "Gagal menyimpan. Coba lagi." };
  const a = same?.[0] as { id: string; cost: number; value: number; quantity: number | null } | undefined;
  if (a) {
    await supabase
      .from("fin_assets")
      .update({ cost: Number(a.cost) + amount, value: Number(a.value) + amount, quantity: a.quantity != null || qty ? Number(a.quantity ?? 0) + qty : null, value_at: new Date().toISOString() })
      .eq("id", a.id);
    await supabase.from("fin_asset_events").insert({ asset_id: a.id, kind: "buy", amount, quantity: qty || null, tx_id: tx.id });
  } else {
    const limit = await getLimit("fin_assets");
    if (limit !== null) {
      const { count } = await supabase.from("fin_assets").select("id", { count: "exact", head: true }).eq("status", "active").eq("side", "asset").neq("kind", "receivable");
      if ((count ?? 0) >= limit) {
        await supabase.from("fin_transactions").delete().eq("id", tx.id);
        return { error: limit === 0 ? "Catat investasi khusus member Plus. Upgrade atau coba Trial Plus untuk membukanya." : `Paket gratis bisa mencatat ${limit} aset/investasi. Tambahkan ke investasi yang sudah ada (nama yang sama), atau upgrade ke Plus.` };
      }
    }
    const { data: na } = await supabase
      .from("fin_assets")
      .insert({ side: "asset", kind, name, quantity: qty || null, unit: qty ? info.unit : null, ticker: kind === "stock" ? name.toUpperCase().slice(0, 4) : null, cost: amount, value: amount })
      .select("id")
      .single();
    if (na) await supabase.from("fin_asset_events").insert({ asset_id: na.id, kind: "buy", amount, quantity: qty || null, tx_id: tx.id });
  }
  refresh();
  return { message: "Tersimpan ✓" };
}

// ---------------------------------------------------------------- Hitung gabungan talangan & uang usaha di pribadi (SQL 119)
const netErr = (m: string) => (/function|schema cache/i.test(m) ? "Hitung gabungan aktif setelah SQL 119 dijalankan." : m);

/** Nyalakan / matikan tampilan selisih untuk satu buku. Catatan tidak berubah. */
export async function setNetView(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const supabase = await createClient();
  const { error } = await supabase.rpc("fin_net_set", { p_book: String(fd.get("book_id")), p_on: fd.get("on") === "1" });
  if (error) return { error: netErr(error.message) };
  refresh();
  return { message: "Tersimpan ✓" };
}

/** Lunasi talangan dan uang usaha di pribadi sebesar jumlah yang sama, tanpa uang berpindah. Plus / Pro AI. */
export async function settleNet(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const amount = money(fd.get("amount"));
  if (!amount) return { error: "Tidak ada yang perlu dilunasi." };
  const [limit, acc] = await Promise.all([getLimit("fin_claim"), getAccount()]);
  if (limit === 0 && !isAdmin(acc.role)) return { error: "Lunasi keduanya sekali tekan khusus member Plus." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("fin_net_settle", { p_book: String(fd.get("book_id")), p_amount: amount });
  if (error) return { error: netErr(error.message) };
  refresh();
  return { message: "Keduanya sudah saling melunasi ✓" };
}

export async function undoNet(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const supabase = await createClient();
  const { error } = await supabase.rpc("fin_net_undo", { p_offset: String(fd.get("offset_id")) });
  if (error) return { error: netErr(error.message) };
  refresh();
  return { message: "Pelunasan dibatalkan ✓" };
}
