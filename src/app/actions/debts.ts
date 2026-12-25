"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getLimit } from "@/lib/plans";
import { getPockets } from "@/lib/finance-server";
import { PARTIES, debtKindOf } from "@/lib/debts";
import type { FormState } from "./auth";

/**
 * Tagihan & Piutang (SQL 037), disimpan di fin_assets:
 *  - Utang/tagihan: side 'debt'. Pinjaman baru bisa langsung masuk ke kantong (utang_masuk).
 *  - Piutang: kind 'receivable'. Uang yang dipinjamkan keluar dari kantong (piutang_beri).
 * Bayar pokok (utang_bayar) & terima piutang (piutang_terima) bukan pengeluaran/pemasukan:
 * hanya memindahkan bentuk uang, jadi kekayaan bersih tetap. Bunga/denda = pengeluaran "Cicilan & utang".
 */
const DEMO: FormState = { error: "Mode demo: belum bisa disimpan." };
const NEED_SQL = "Fitur ini aktif setelah SQL 037 dijalankan.";
const money = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/[^\d]/g, "")) || 0;
const int = (v: FormDataEntryValue | null) => Math.max(0, Math.floor(Number(String(v ?? "").replace(/[^\d]/g, "")) || 0));
const str = (f: FormData, k: string, max = 60) => String(f.get(k) ?? "").trim().slice(0, max);
const sqlErr = (m: string) => (/column|schema cache|relation|check constraint/i.test(m) ? NEED_SQL : m);
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

function refresh() {
  for (const p of ["/keuangan", "/keuangan/tagihan", "/keuangan/kekayaan", "/keuangan/laporan", "/dashboard", "/today"]) revalidatePath(p);
}

async function personalPocket(id: string) {
  return (await getPockets()).find((p) => p.id === id && !p.book_id && p.own !== false && p.wallet === "personal");
}

/** Catat tagihan (saya berutang) atau piutang (saya meminjamkan). */
export async function addDebt(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const dir = str(f, "dir") === "lend" ? "lend" : "owe";
  const party = PARTIES.some((p) => p.key === str(f, "party_type")) ? str(f, "party_type") : "lainnya";
  const partyName = str(f, "party_name", 60);
  const amount = money(f.get("amount"));
  if (!amount) return { error: dir === "owe" ? "Isi sisa yang harus dibayar." : "Isi jumlah uang yang dipinjamkan." };
  const name = str(f, "name") || (dir === "owe" ? `${PARTIES.find((p) => p.key === party)?.label ?? "Tagihan"}${partyName ? ` ${partyName}` : ""}` : `Dipinjam ${partyName || "teman"}`);
  const installment = money(f.get("installment"));
  const tenor = int(f.get("tenor"));
  const paid = int(f.get("paid_count"));
  const dueDay = int(f.get("due_day"));
  const due = str(f, "due_date", 10);
  const rate = Number(String(f.get("rate") ?? "").replace(",", ".")) || 0;
  const fresh = f.get("fresh") === "on"; // pinjaman baru: uangnya baru diterima / baru dipinjamkan hari ini
  const supabase = await createClient();

  const limit = await getLimit("fin_debts");
  if (limit !== null) {
    const { count, error } = await supabase.from("fin_assets").select("id", { count: "exact", head: true }).eq("status", "active").or("side.eq.debt,kind.eq.receivable");
    if (error) return { error: NEED_SQL };
    if ((count ?? 0) >= limit) return { error: `Paket gratis bisa mencatat ${limit} tagihan/piutang aktif. Upgrade ke Plus untuk mencatat semuanya.` };
  }
  const pocket = fresh ? await personalPocket(String(f.get("pocket_id") ?? "")) : null;
  if (fresh && !pocket) return { error: dir === "owe" ? "Pilih kantong tempat uang pinjaman masuk." : "Pilih kantong asal uang yang dipinjamkan." };

  const { data: a, error } = await supabase
    .from("fin_assets")
    .insert({
      side: dir === "owe" ? "debt" : "asset",
      kind: dir === "owe" ? debtKindOf(party) : "receivable",
      name,
      cost: 0,
      value: amount,
      rate: rate > 0 && rate < 1000 ? rate : null,
      maturity_date: !dueDay && isDate(due) ? due : null,
      party_type: party,
      party_name: partyName || null,
      party_wa: dir === "lend" ? str(f, "party_wa", 20).replace(/[^\d+]/g, "") || null : null,
      principal: money(f.get("principal")) || amount,
      installment: dueDay && installment ? installment : null,
      tenor: dueDay && tenor ? tenor : null,
      paid_count: dueDay && tenor ? Math.min(paid, tenor) : 0,
      due_day: dueDay >= 1 && dueDay <= 31 ? dueDay : null,
      start_date: fresh ? new Date().toISOString().slice(0, 10) : null,
    })
    .select("id")
    .single();
  if (error || !a) return { error: sqlErr(error?.message ?? "Gagal menyimpan.") };

  let txId: string | null = null;
  if (pocket) {
    const row =
      dir === "owe"
        ? { kind: "in", wallet: "personal", pocket_id: pocket.id, category: "utang_masuk", amount, note: name }
        : { kind: "out", wallet: "personal", pocket_id: pocket.id, category: "piutang_beri", amount, note: name };
    const { data: tx } = await supabase.from("fin_transactions").insert(row).select("id").single();
    txId = tx?.id ?? null;
  }
  await supabase.from("fin_asset_events").insert({ asset_id: a.id, kind: pocket ? (dir === "owe" ? "borrow" : "lend") : "open", amount, tx_id: txId });
  refresh();
  return { message: "Tersimpan ✓ Pengingat jatuh tempo aktif." };
}

type Row = { id: string; side: string; kind: string; name: string; value: number; installment: number | null; tenor: number | null; paid_count: number | null; due_day: number | null };

async function load(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("fin_assets").select("id, side, kind, name, value, installment, tenor, paid_count, due_day").eq("id", id).eq("status", "active").maybeSingle();
  return data ? { supabase, d: { ...(data as Row), value: Number(data.value), installment: data.installment == null ? null : Number(data.installment) } } : null;
}

/** Bayar tagihan / cicilan dari kantong pribadi. Bisa memisahkan bunga/denda (pengeluaran). */
export async function payDebt(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  return pay(String(f.get("id") ?? ""), money(f.get("amount")), money(f.get("interest")), String(f.get("pocket_id") ?? ""), str(f, "date", 10));
}

async function pay(id: string, amount: number, interest: number, pocketId: string, date: string): Promise<FormState> {
  const r = await load(id);
  if (!r || r.d.side !== "debt") return { error: "Tagihan tidak ditemukan." };
  const { supabase, d } = r;
  if (!amount) return { error: "Isi nominal yang dibayar." };
  if (interest >= amount) return { error: "Bunga/biaya harus lebih kecil dari total yang dibayar." };
  const pocket = await personalPocket(pocketId);
  if (!pocket) return { error: "Pilih kantong yang dipakai membayar." };
  const principal = Math.min(amount - interest, d.value);
  const extra = amount - interest - principal; // lebih bayar dianggap biaya
  const when = isDate(date) ? { tx_date: date } : {};
  let txId: string | null = null;
  if (principal > 0) {
    const { data: tx } = await supabase.from("fin_transactions").insert({ kind: "out", wallet: "personal", pocket_id: pocket.id, category: "utang_bayar", amount: principal, note: d.name, ...when }).select("id").single();
    txId = tx?.id ?? null;
  }
  if (interest + extra > 0) {
    const { data: tx } = await supabase.from("fin_transactions").insert({ kind: "out", wallet: "personal", pocket_id: pocket.id, category: "cicilan", amount: interest + extra, note: `Bunga/biaya ${d.name}`, ...when }).select("id").single();
    txId = txId ?? tx?.id ?? null;
  }
  const left = Math.max(0, d.value - principal);
  const paidCount = d.due_day ? Math.min((d.paid_count ?? 0) + 1, d.tenor ?? 9999) : d.paid_count ?? 0;
  const { error } = await supabase.from("fin_assets").update({ value: left, value_at: new Date().toISOString(), status: left ? "active" : "closed", paid_count: paidCount }).eq("id", d.id);
  if (error) await supabase.from("fin_assets").update({ value: left, value_at: new Date().toISOString(), status: left ? "active" : "closed" }).eq("id", d.id);
  await supabase.from("fin_asset_events").insert({ asset_id: d.id, kind: "pay", amount, gain: interest + extra || null, tx_id: txId });
  refresh();
  return { message: left ? `Tercatat ✓ Sisa Rp${left.toLocaleString("id-ID")}` : "Lunas! 🎉 Satu beban selesai." };
}

/** Catat > Pengeluaran > Cicilan & utang, dengan memilih tagihan yang dibayar. */
export async function payDebtFromCatat(f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  return pay(String(f.get("debt_id") ?? ""), money(f.get("amount")), 0, String(f.get("pocket_id") ?? ""), str(f, "tx_date", 10));
}

/** Piutang dibayar (sebagian/lunas), uangnya masuk ke kantong pribadi. */
export async function collectDebt(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const r = await load(String(f.get("id") ?? ""));
  if (!r || r.d.kind !== "receivable") return { error: "Piutang tidak ditemukan." };
  const { supabase, d } = r;
  const amount = Math.min(money(f.get("amount")), d.value);
  if (!amount) return { error: "Isi nominal yang diterima." };
  const pocket = await personalPocket(String(f.get("pocket_id") ?? ""));
  if (!pocket) return { error: "Pilih kantong tujuan uangnya." };
  const { data: tx } = await supabase.from("fin_transactions").insert({ kind: "in", wallet: "personal", pocket_id: pocket.id, category: "piutang_terima", amount, note: d.name }).select("id").single();
  const left = d.value - amount;
  await supabase.from("fin_assets").update({ value: left, value_at: new Date().toISOString(), status: left ? "active" : "closed" }).eq("id", d.id);
  await supabase.from("fin_asset_events").insert({ asset_id: d.id, kind: "collect", amount, tx_id: tx?.id ?? null });
  refresh();
  return { message: left ? `Tercatat ✓ Sisa Rp${left.toLocaleString("id-ID")}` : "Lunas ✓ Selamat, satu beban selesai." };
}

/** Ubah sisa (misal setelah cek aplikasi bank) atau ikhlaskan piutang. */
export async function setDebtLeft(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const r = await load(String(f.get("id") ?? ""));
  if (!r) return { error: "Data tidak ditemukan." };
  const { supabase, d } = r;
  const left = money(f.get("value"));
  await supabase.from("fin_assets").update({ value: left, value_at: new Date().toISOString(), status: left ? "active" : "closed" }).eq("id", d.id);
  await supabase.from("fin_asset_events").insert({ asset_id: d.id, kind: "value", amount: left });
  refresh();
  return { message: left ? "Sisa diperbarui ✓" : d.kind === "receivable" ? "Piutang ditutup ✓" : "Ditandai lunas ✓" };
}
