import "server-only";
import { cache } from "react";
import { type Debt, TAGIHAN } from "./debts";
import { getBooks } from "./finance-server";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { periodLabel } from "./payroll";

/**
 * Utang & piutang per buku usaha/keluarga/kas (SQL 132). Bentuknya disamakan dengan Debt (pribadi) supaya tampilan,
 * jatuh tempo, dan pengingatnya memakai hitungan yang sama. Biaya/pemasukan baru dicatat saat uangnya dibayar/diterima.
 */
export type BookDebt = Debt & { book_id: string; debt_kind: "expense" | "income" | "loan"; shop_id: string | null; source: string; staff_id: string | null; note: string | null };
export type PayrollDue = { run_id: string; shop_id: string; shop_name: string; book_id: string; period: string; total: number; people: number; due_date: string | null };

type Row = {
  id: string; book_id: string; shop_id: string | null; side: "owe" | "lend"; kind: BookDebt["debt_kind"]; name: string; party_type: string; party_name: string | null; party_wa: string | null; category: string;
  amount: number; paid: number; status: "active" | "done"; start_date: string; due_date: string | null; due_day: number | null; installment: number | null; tenor: number | null; paid_count: number; last_pay: string | null;
  source: string; order_id: string | null; staff_id: string | null; note: string | null; created_at: string;
};
const PAGE = 1000;

const toDebt = (r: Row): BookDebt => ({
  id: r.id,
  side: r.side === "owe" ? "debt" : "asset",
  kind: r.side === "owe" ? "loan" : "receivable",
  name: r.name,
  value: Math.max(0, Number(r.amount) - Number(r.paid)),
  principal: Number(r.amount),
  cost: 0, quantity: null, unit: null, ticker: null, rate: null,
  maturity_date: r.due_date,
  note: r.note,
  status: r.status === "active" ? "active" : "closed",
  value_at: r.created_at,
  party_type: r.party_type, party_name: r.party_name, party_wa: r.party_wa,
  installment: r.installment == null ? null : Number(r.installment),
  tenor: r.tenor, paid_count: r.paid_count, due_day: r.due_day, start_date: r.start_date, last_pay: r.last_pay,
  book_id: r.book_id, debt_kind: r.kind, category: r.category, shop_id: r.shop_id, source: r.source, order_id: r.order_id, staff_id: r.staff_id,
  href: `${TAGIHAN}?b=${r.book_id}`,
});

/** Semua catatan aktif di buku yang saya miliki atau kelola. ready = false bila SQL 132 belum dijalankan. */
async function getBookDebtsRaw(): Promise<{ list: BookDebt[]; ready: boolean }> {
  if (isDemoMode) return { list: DEMO, ready: true };
  const ids = (await getBooks()).filter((b) => b.status === "active" && b.role !== "recorder").map((b) => b.id);
  const supabase = await createClient();
  const out: BookDebt[] = [];
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase.from("fin_book_debts").select("*").in("book_id", ids).eq("status", "active").order("created_at").order("id").range(i, i + PAGE - 1);
    if (error) return { list: [], ready: false };
    out.push(...((data ?? []) as Row[]).map(toDebt));
    if ((data ?? []).length < PAGE) return { list: out, ready: true };
  }
}
export const getBookDebts = cache(getBookDebtsRaw);

/** Catatan yang sudah lunas di satu buku, terbaru dulu (30 terakhir). */
export async function getBookDebtsDone(bookId: string): Promise<BookDebt[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("fin_book_debts").select("*").eq("book_id", bookId).eq("status", "done").order("last_pay", { ascending: false, nullsFirst: false }).limit(30);
  return ((data ?? []) as Row[]).map(toDebt);
}

/** Gaji yang sudah dihitung tapi belum dibayar (draf), di buku yang saya miliki atau kelola. Dihitung langsung dari Penggajian. */
async function getPayrollUnpaidRaw(): Promise<PayrollDue[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("payroll_unpaid");
  return error ? [] : ((data ?? []) as PayrollDue[]).map((r) => ({ ...r, total: Number(r.total) }));
}
export const getPayrollUnpaid = cache(getPayrollUnpaidRaw);

/** Membuka gaji periode itu di bisnis yang benar (pemilik bisa punya beberapa bisnis). */
export const payrollHref = (p: Pick<PayrollDue, "shop_id" | "period">) => `/api/bisnis/pilih?id=${p.shop_id}&ke=gaji-${p.period}`;
/** Gaji yang belum dibayar dalam bentuk tagihan (untuk daftar jatuh tempo). */
export const payrollAsDebt = (p: PayrollDue): Debt => ({
  id: p.run_id, side: "debt", kind: "loan", name: `Gaji ${periodLabel(p.period)} · ${p.shop_name}`, value: p.total, cost: 0, quantity: null, unit: null, ticker: null, rate: null,
  maturity_date: p.due_date, note: null, status: "active", value_at: "", party_type: "karyawan", party_name: `${p.people} karyawan`, book_id: p.book_id, href: payrollHref(p),
});

export type BookTotals = { owe: number; lend: number; payroll: number; list: BookDebt[]; pay: PayrollDue[] };
/** Total utang & piutang satu buku yang masih berjalan. payroll = gaji belum dibayar (di luar owe). */
export async function getBookTotals(bookId: string): Promise<BookTotals> {
  const [{ list }, pay] = await Promise.all([getBookDebts(), getPayrollUnpaid()]);
  const mine = list.filter((d) => d.book_id === bookId);
  const p = pay.filter((r) => r.book_id === bookId);
  const sum = (side: "debt" | "asset") => mine.filter((d) => d.side === side).reduce((n, d) => n + d.value, 0);
  return { owe: sum("debt"), lend: sum("asset"), payroll: p.reduce((n, r) => n + r.total, 0), list: mine, pay: p };
}

/** Piutang dari satu pesanan (pelanggan bayar nanti / baru DP). Operator kasir juga bisa melihatnya. */
export async function getOrderDebt(orderId: string): Promise<BookDebt | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("fin_book_debts").select("*").eq("order_id", orderId).maybeSingle();
  return error || !data ? null : toDebt(data as Row);
}

const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const demo = (r: Partial<Row>): BookDebt =>
  toDebt({ id: "x", book_id: "bk1", shop_id: null, side: "owe", kind: "expense", name: "", party_type: "supplier", party_name: null, party_wa: null, category: "bahan", amount: 0, paid: 0, status: "active", start_date: day(-5), due_date: null, due_day: null, installment: null, tenor: null, paid_count: 0, last_pay: null, source: "manual", order_id: null, staff_id: null, note: null, created_at: day(-5), ...r });
const DEMO: BookDebt[] = [
  demo({ id: "bd1", name: "Belanja stok Bu Sri", party_name: "Bu Sri", party_wa: "6281234567890", amount: 1_100_000, paid: 400_000, paid_count: 1, due_date: day(2), source: "stok" }),
  demo({ id: "bd2", name: "Sewa ruko Januari", party_type: "sewa", party_name: "Pak Harto", category: "sewa", amount: 1_500_000, due_date: day(9) }),
  demo({ id: "bd3", side: "lend", kind: "income", name: "Pesanan #K7A21C · Andi", party_type: "pelanggan", party_name: "Andi", party_wa: "6281234567890", category: "penjualan", amount: 450_000, paid: 200_000, paid_count: 1, due_date: day(1), source: "kasir" }),
  demo({ id: "bd4", side: "lend", kind: "loan", name: "Kasbon Rina", party_type: "karyawan", party_name: "Rina", category: "pinjaman", amount: 300_000 }),
];
