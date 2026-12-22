import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getAccount, isAdmin } from "./plans";
import { getBooks, getPockets } from "./finance-server";
import { getMe } from "./me";
import { heldBalance } from "./pockets";
import { KINDS, groupOf, nowValue, type Asset } from "./networth";
import { SOURCE_LABEL, cryptoPrice, goldPrice, stockPrice } from "./prices";
import { getProjectDue } from "./project-money-server";
import { todayJakarta } from "./format";
import { daysBetween, dueAmount, nextDue, type Debt } from "./debts";

/** Sisa talangan saya per buku usaha (piutang pribadi). Kosong bila SQL 032 belum dijalankan. */
async function getAdvancesRaw(): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (isDemoMode) return new Map([["bk1", 350_000]]);
  const [supabase, me] = await Promise.all([createClient(), getMe()]);
  // Hanya talangan saya sendiri (pengelola buku juga bisa melihat talangan anggota lain, SQL 033).
  const { data, error } = await supabase.from("fin_advances").select("book_id, kind, amount").eq("user_id", me.user?.id ?? "").limit(10000);
  if (error) return out;
  for (const r of (data ?? []) as { book_id: string; kind: string; amount: number }[])
    out.set(r.book_id, (out.get(r.book_id) ?? 0) + (r.kind === "lend" ? 1 : -1) * Number(r.amount));
  for (const [k, v] of out) if (v <= 0) out.delete(k);
  return out;
}
export const getAdvances = cache(getAdvancesRaw);

/** Uang buku yang masih saya pegang di kantong pribadi, per buku (SQL 071). Kosong bila SQL belum dijalankan. */
async function getHoldsRaw(): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (isDemoMode) return out;
  const [supabase, me] = await Promise.all([createClient(), getMe()]);
  const { data, error } = await supabase.from("fin_holds").select("book_id, kind, amount").eq("user_id", me.user?.id ?? "").limit(10000);
  if (error) return out;
  for (const r of (data ?? []) as { book_id: string; kind: string; amount: number }[])
    out.set(r.book_id, (out.get(r.book_id) ?? 0) + (r.kind === "hold" ? 1 : -1) * Number(r.amount));
  for (const [k, v] of out) if (v <= 0) out.delete(k);
  return out;
}
export const getHolds = cache(getHoldsRaw);

/** Hitung gabungan (SQL 119): apakah saya menyalakannya di buku ini + 3 pelunasan terakhir. Mati bila SQL belum dijalankan. */
export async function getNetView(bookId: string): Promise<{ on: boolean; offsets: { id: string; date: string; amount: number }[] }> {
  if (isDemoMode) return { on: false, offsets: [] };
  const [supabase, me] = await Promise.all([createClient(), getMe()]);
  const uid = me.user?.id ?? "";
  const [m, o] = await Promise.all([
    supabase.from("fin_book_members").select("net_view").eq("book_id", bookId).eq("user_id", uid).maybeSingle(),
    supabase.from("fin_advances").select("offset_id, amount, created_at").eq("book_id", bookId).eq("user_id", uid).eq("kind", "offset").order("created_at", { ascending: false }).limit(3),
  ]);
  return {
    on: !m.error && !!(m.data as { net_view?: boolean } | null)?.net_view,
    offsets: ((o.error ? [] : (o.data ?? [])) as { offset_id: string; amount: number; created_at: string }[]).map((r) => ({ id: r.offset_id, amount: Number(r.amount), date: new Date(r.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }) })),
  };
}

/** Uang buku yang dipegang tiap anggota (untuk pemilik/pengelola). */
export async function getBookHolds(bookId: string): Promise<{ user_id: string; name: string; left: number; me: boolean }[]> {
  if (isDemoMode) return [];
  const [supabase, me] = await Promise.all([createClient(), getMe()]);
  const [{ data, error }, { data: people }] = await Promise.all([
    supabase.from("fin_holds").select("user_id, kind, amount").eq("book_id", bookId).limit(10000),
    supabase.rpc("fin_book_people", { p_book: bookId }),
  ]);
  if (error) return [];
  const sum = new Map<string, number>();
  for (const r of (data ?? []) as { user_id: string; kind: string; amount: number }[]) sum.set(r.user_id, (sum.get(r.user_id) ?? 0) + (r.kind === "hold" ? 1 : -1) * Number(r.amount));
  const names = new Map(((people ?? []) as { user_id: string; full_name: string | null }[]).map((p) => [p.user_id, (p.full_name ?? "Anggota").split(" ")[0]]));
  return [...sum.entries()]
    .filter(([, v]) => v > 0)
    .map(([uid, left]) => ({ user_id: uid, name: uid === me.user?.id ? "Anda" : names.get(uid) ?? "Anggota", left, me: uid === me.user?.id }))
    .sort((a, b) => Number(b.me) - Number(a.me) || b.left - a.left);
}

const DEMO_ASSETS: Asset[] = [
  { id: "a1", side: "asset", kind: "gold", name: "Emas Antam", quantity: 10, unit: "gram", ticker: null, cost: 12_500_000, value: 14_200_000, rate: null, maturity_date: null, note: null, status: "active", value_at: new Date().toISOString() },
  { id: "a2", side: "asset", kind: "deposit", name: "Deposito BRI", quantity: null, unit: null, ticker: null, cost: 10_000_000, value: 10_000_000, rate: 4.5, maturity_date: "2027-02-15", note: null, status: "active", value_at: new Date().toISOString() },
  { id: "a3", side: "asset", kind: "stock", name: "BBCA", quantity: 300, unit: "lembar", ticker: "BBCA", cost: 2_850_000, value: 2_640_000, rate: null, maturity_date: null, note: null, status: "active", value_at: new Date().toISOString() },
  { id: "a4", side: "asset", kind: "vehicle", name: "Motor Vario", quantity: null, unit: null, ticker: null, cost: 0, value: 14_000_000, rate: null, maturity_date: null, note: null, status: "active", value_at: new Date().toISOString() },
  { id: "a5", side: "debt", kind: "loan", name: "Cicilan motor", quantity: null, unit: null, ticker: null, cost: 0, value: 6_000_000, rate: null, maturity_date: null, note: null, status: "active", value_at: new Date().toISOString(), party_type: "leasing", party_name: "Adira", principal: 18_000_000, installment: 750_000, tenor: 24, paid_count: 16, due_day: Number(todayJakarta().slice(8, 10)) + 1 > 28 ? 28 : Number(todayJakarta().slice(8, 10)) + 1 },
  { id: "a6", side: "debt", kind: "credit", name: "Shopee PayLater", quantity: null, unit: null, ticker: null, cost: 0, value: 1_200_000, rate: null, maturity_date: null, note: null, status: "active", value_at: new Date().toISOString(), party_type: "paylater", party_name: "Shopee", principal: 1_200_000, installment: 400_000, tenor: 3, paid_count: 0, due_day: 25 },
  { id: "a7", side: "asset", kind: "receivable", name: "Dipinjam Andi", quantity: null, unit: null, ticker: null, cost: 0, value: 500_000, rate: null, maturity_date: todayJakarta(), note: null, status: "active", value_at: new Date().toISOString(), party_type: "teman", party_name: "Andi", party_wa: "081234567890", principal: 500_000 },
];

/** Harga terkini untuk investasi yang bisa dihitung otomatis (khusus Plus). */
async function withLive(list: Asset[]): Promise<Asset[]> {
  const g = list.some((a) => a.kind === "gold" && a.quantity) ? await goldPrice() : null;
  const gold = g?.buyback ?? null;
  return Promise.all(
    list.map(async (a) => {
      const q = Number(a.quantity) || 0;
      if (!q || a.status !== "active") return a;
      let price: number | null = null;
      if (a.kind === "gold") price = gold;
      else if (a.kind === "stock" && a.ticker) price = await stockPrice(a.ticker);
      else if (a.kind === "crypto" && a.ticker) price = await cryptoPrice(a.ticker);
      const src = KINDS[a.kind].live;
      return price && src ? { ...a, live: { price, value: Math.round(price * q), source: a.kind === "gold" && g ? `buyback · ${g.source}` : SOURCE_LABEL[src] } } : a;
    }),
  );
}

async function getAssetsRaw(): Promise<{ assets: Asset[]; ready: boolean; live: boolean }> {
  const acc = await getAccount();
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  if (isDemoMode) return { assets: DEMO_ASSETS, ready: true, live: plus };
  const supabase = await createClient();
  const { data, error } = await supabase.from("fin_assets").select("*").eq("status", "active").order("created_at");
  if (error) return { assets: [], ready: false, live: false };
  const n = (v: unknown) => (v == null ? null : Number(v));
  const list = ((data ?? []) as Asset[]).map((a) => ({ ...a, cost: Number(a.cost), value: Number(a.value), quantity: n(a.quantity), rate: n(a.rate), principal: n(a.principal), installment: n(a.installment) }));
  return { assets: plus ? await withLive(list) : list, ready: true, live: plus };
}
export const getAssets = cache(getAssetsRaw);

export type NetWorth = {
  cash: number;
  receivable: number;
  /** Uang yang dipinjam orang lain (Tagihan & Piutang, SQL 037). */
  lent: number;
  /** Nilai project yang belum dibayar klien (SQL 033). */
  projectDue: number;
  invest: number;
  other: number;
  debt: number;
  /** Uang usaha/buku yang masih saya pegang di kantong pribadi (SQL 071): bukan milik pribadi. */
  held: number;
  net: number;
  bizCash: number;
  /** Termasuk kas usaha milik saya (talangan saling hapus). */
  total: number;
  investCost: number;
};

async function getNetWorthRaw(): Promise<NetWorth> {
  const [pockets, books, adv, held, { assets }, due] = await Promise.all([getPockets(), getBooks(), getAdvances(), getHolds(), getAssets(), getProjectDue()]);
  const mine = new Set(books.filter((b) => b.mine && b.kind === "business" && !b.managed).map((b) => b.id));
  const cash = pockets.filter((p) => !p.book_id && p.own !== false).reduce((n, p) => n + p.balance, 0);
  const bizCash = heldBalance(pockets.filter((p) => p.book_id && mine.has(p.book_id)));
  const receivable = [...adv.values()].reduce((n, v) => n + v, 0);
  const sum = (g: string) => assets.filter((a) => groupOf(a) === g).reduce((n, a) => n + nowValue(a), 0);
  const invest = sum("invest");
  const lent = assets.filter((a) => a.kind === "receivable").reduce((n, a) => n + nowValue(a), 0);
  const other = sum("asset") - lent;
  const debt = sum("debt");
  const projectDue = isDemoMode ? 0 : due.left;
  // Uang buku yang saya pegang ada di saldo pribadi, tapi bukan milik saya: dikurangkan (tidak dihitung dua kali).
  const heldSum = [...held.values()].reduce((n, v) => n + v, 0);
  const net = cash + receivable + lent + projectDue + invest + other - debt - heldSum;
  const ownAdv = [...adv.entries()].filter(([k]) => mine.has(k)).reduce((n, [, v]) => n + v, 0);
  const ownHeld = [...held.entries()].filter(([k]) => mine.has(k)).reduce((n, [, v]) => n + v, 0);
  const investCost = assets.filter((a) => groupOf(a) === "invest").reduce((n, a) => n + a.cost, 0);
  return { cash, receivable, lent, projectDue, invest, other, debt, held: heldSum, net, bizCash, total: net + bizCash - ownAdv + ownHeld, investCost };
}
export const getNetWorth = cache(getNetWorthRaw);

/** Talangan semua anggota di satu buku (untuk pemilik/pengelola): siapa menalangi berapa. */
export async function getBookAdvances(bookId: string): Promise<{ user_id: string; name: string; left: number; me: boolean }[]> {
  if (isDemoMode) return [{ user_id: "demo", name: "Anda", left: 350_000, me: true }];
  const [supabase, me] = await Promise.all([createClient(), getMe()]);
  const [{ data, error }, { data: people }] = await Promise.all([
    supabase.from("fin_advances").select("user_id, kind, amount").eq("book_id", bookId).limit(10000),
    supabase.rpc("fin_book_people", { p_book: bookId }),
  ]);
  if (error) return [];
  const sum = new Map<string, number>();
  for (const r of (data ?? []) as { user_id: string; kind: string; amount: number }[]) sum.set(r.user_id, (sum.get(r.user_id) ?? 0) + (r.kind === "lend" ? 1 : -1) * Number(r.amount));
  const names = new Map(((people ?? []) as { user_id: string; full_name: string | null }[]).map((p) => [p.user_id, (p.full_name ?? "Anggota").split(" ")[0]]));
  return [...sum.entries()]
    .filter(([, v]) => v > 0)
    .map(([uid, left]) => ({ user_id: uid, name: uid === me.user?.id ? "Anda" : names.get(uid) ?? "Anggota", left, me: uid === me.user?.id }))
    .sort((a, b) => Number(b.me) - Number(a.me) || b.left - a.left);
}

/** Tagihan & piutang yang jatuh tempo dalam `days` hari (termasuk yang terlewat). Ringan: tanpa harga terkini (Home, Hari ini). */
async function getDueSoonRaw(days = 7): Promise<{ list: (Debt & { due: string })[]; owe: number; lend: number }> {
  const today = todayJakarta();
  let rows: Debt[];
  if (isDemoMode) rows = DEMO_ASSETS.filter((a) => a.side === "debt" || a.kind === "receivable") as Debt[];
  else {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("fin_assets")
      .select("id, side, kind, name, value, installment, tenor, paid_count, due_day, maturity_date, status, party_type, party_name")
      .eq("status", "active")
      .or("side.eq.debt,kind.eq.receivable")
      .limit(200);
    if (error) return { list: [], owe: 0, lend: 0 };
    rows = ((data ?? []) as Debt[]).map((r) => ({ ...r, value: Number(r.value), installment: r.installment == null ? null : Number(r.installment) }));
  }
  const list = rows
    .map((d) => ({ ...d, due: nextDue(d, today) ?? "" }))
    .filter((d) => d.due && daysBetween(today, d.due) <= days)
    .sort((a, b) => a.due.localeCompare(b.due));
  const sum = (lend: boolean) => list.filter((d) => (d.kind === "receivable") === lend).reduce((n, d) => n + dueAmount(d), 0);
  return { list, owe: sum(false), lend: sum(true) };
}
export const getDueSoon = cache(getDueSoonRaw);
