import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getAccount, isAdmin } from "./plans";
import { getBooks, getPockets } from "./finance-server";
import { getMe } from "./me";
import { PASS } from "./finance";
import { heldBalance } from "./pockets";
import { KINDS, groupOf, nowValue, type Asset } from "./networth";
import { SOURCE_LABEL, cryptoPrice, goldPrice, stockPrice } from "./prices";
import { getProjectDue } from "./project-money-server";
import { todayJakarta } from "./format";
import { ownBookWorth } from "./equity";
import { splitAdvances, type AdvParts } from "./advance-split";
import { getBookDebts, getPayrollUnpaid, payrollAsDebt } from "./book-debts-server";
import { daysBetween, dueAmount, nextDue, type Debt } from "./debts";

type AdvDb = { user_id: string; book_id: string; kind: string; amount: number; created_at: string; tx: { category: string } | null };
const PAGE = 1000;

/** Baris uang pribadi di buku (SQL 032/114), urut dari yang paling lama. null = SQL belum dijalankan. */
async function advRows(filter: { user?: string; books?: string[] }): Promise<AdvDb[] | null> {
  const supabase = await createClient();
  const out: AdvDb[] = [];
  for (let i = 0; ; i += PAGE) {
    let q = supabase.from("fin_advances").select("user_id, book_id, kind, amount, created_at, tx:fin_transactions(category)");
    if (filter.user) q = q.eq("user_id", filter.user);
    if (filter.books) q = q.in("book_id", filter.books);
    const { data, error } = await q.order("created_at").order("id").range(i, i + PAGE - 1);
    if (error) return null;
    out.push(...((data ?? []) as unknown as AdvDb[]));
    if ((data ?? []).length < PAGE) return out;
  }
}
const toParts = (rows: AdvDb[]) => splitAdvances(rows.map((r) => ({ kind: r.kind, amount: Number(r.amount), loan: r.tx?.category === "pinjam_usaha" })));

const myAdvRows = cache(async (): Promise<AdvDb[]> => {
  const me = await getMe();
  // Hanya milik saya sendiri (pengelola buku juga bisa melihat talangan anggota lain, SQL 033).
  return me.user?.id ? ((await advRows({ user: me.user.id })) ?? []) : [];
});

/** Sisa talangan & pinjaman saya per buku (piutang pribadi). Kosong bila SQL 032 belum dijalankan. */
async function getAdvancePartsRaw(): Promise<Map<string, AdvParts>> {
  if (isDemoMode) return new Map([["bk1", { talangan: 350_000, pinjaman: 0, left: 350_000 }]]);
  const by = new Map<string, AdvDb[]>();
  for (const r of await myAdvRows()) by.set(r.book_id, [...(by.get(r.book_id) ?? []), r]);
  return new Map([...by.entries()].map(([k, rows]) => [k, toParts(rows)] as const).filter(([, p]) => p.left > 0));
}
export const getAdvanceParts = cache(getAdvancePartsRaw);
export const getAdvances = cache(async () => new Map([...(await getAdvanceParts()).entries()].map(([k, p]) => [k, p.left])));

/**
 * Modal saya per buku usaha: uang pribadi yang dipindah sebagai modal + talangan/pinjaman yang direlakan jadi modal,
 * dikurangi modal yang sudah diambil kembali. Dihitung sebesar uang yang disetor (bukan nilai usahanya).
 */
async function getCapitalRaw(): Promise<Map<string, number>> {
  if (isDemoMode) return new Map([["bk1", 500_000]]);
  const [supabase, me, books, adv] = await Promise.all([createClient(), getMe(), getBooks(), myAdvRows()]);
  const biz = new Set(books.filter((b) => b.kind === "business" && b.status === "active").map((b) => b.id));
  const out = new Map<string, number>();
  const add = (id: string | null, v: number) => id && biz.has(id) && out.set(id, (out.get(id) ?? 0) + v);
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase.from("fin_transactions").select("book_id, category, amount").eq("user_id", me.user?.id ?? "").eq("kind", "transfer").in("category", ["tambah_modal", "modal_kembali"]).order("created_at").order("id").range(i, i + PAGE - 1);
    if (error) break;
    for (const t of data ?? []) add(t.book_id as string | null, (t.category === "tambah_modal" ? 1 : -1) * Number(t.amount));
    if ((data ?? []).length < PAGE) break;
  }
  for (const a of adv) if (a.kind === "capital") add(a.book_id, Number(a.amount));
  for (const [k, v] of out) if (v <= 0) out.delete(k);
  return out;
}
export const getCapital = cache(getCapitalRaw);

/** Sisa pinjaman usaha dari bank/orang lain (diterima dikurangi pokok yang dibayar), per buku. */
export async function getBizLoans(ids: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (isDemoMode || !ids.length) return out;
  const supabase = await createClient();
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase.from("fin_transactions").select("book_id, category, amount").in("book_id", ids).in("category", ["pinjaman_masuk", "bayar_pinjaman"]).order("created_at").order("id").range(i, i + PAGE - 1);
    if (error) break;
    for (const t of data ?? []) out.set(t.book_id as string, (out.get(t.book_id as string) ?? 0) + (t.category === "pinjaman_masuk" ? 1 : -1) * Number(t.amount));
    if ((data ?? []).length < PAGE) break;
  }
  for (const [k, v] of out) if (v <= 0) out.delete(k);
  return out;
}

/** Modal yang disetor orang lain (partner atau investor) dikurangi yang sudah dikembalikan, per buku. */
async function othersCapital(ids: string[], uid: string): Promise<Map<string, number>> {
  const supabase = await createClient();
  const out = new Map<string, number>();
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase.from("fin_transactions").select("book_id, user_id, kind, category, amount").in("book_id", ids).in("category", ["tambah_modal", "modal_kembali", "modal"]).order("created_at").order("id").range(i, i + PAGE - 1);
    if (error) return out;
    for (const t of data ?? []) {
      // Pindah dana = setoran anggota; masuk/keluar biasa = pihak luar, siapa pun yang mencatat.
      if (t.kind === "transfer" && t.user_id === uid) continue;
      if (t.kind !== "transfer" && (t.category === "modal") !== (t.kind === "in")) continue;
      const k = t.book_id as string;
      out.set(k, (out.get(k) ?? 0) + (t.category === "modal_kembali" ? -1 : 1) * Number(t.amount));
    }
    if ((data ?? []).length < PAGE) return out;
  }
}

export type BizDebt = { book_id: string; name: string; /** Talangan & pinjaman dari anggota lain. */ members: number; /** Bank, supplier, gaji belum dibayar, dan utang usaha lain. */ loans: number; /** Pelanggan belum bayar, kasbon, dan piutang usaha lain (SQL 132). */ claims: number; /** Uang usaha di kantong pribadi anggota lain. */ held: number; /** Modal dari partner / investor: bukan kekayaan saya. */ capital: number };
/** Utang & piutang usaha milik saya terhadap orang lain (dibayar dari kas usaha, bukan utang pribadi). */
async function getBizDebtsRaw(): Promise<BizDebt[]> {
  if (isDemoMode) return [];
  const [books, me, supabase] = await Promise.all([getBooks(), getMe(), createClient()]);
  const mine = books.filter((b) => b.mine && b.kind === "business" && !b.managed && b.status === "active");
  if (!mine.length) return [];
  const ids = mine.map((b) => b.id);
  const uid = me.user?.id;
  const [{ list: ledger }, unpaid, adv, loans, others, holds] = await Promise.all([getBookDebts(), getPayrollUnpaid(), advRows({ books: ids }), getBizLoans(ids), othersCapital(ids, uid ?? ""), supabase.from("fin_holds").select("book_id, kind, amount").in("book_id", ids).neq("user_id", uid ?? "").limit(1000)]);
  return mine.map((b) => ({
    book_id: b.id,
    name: b.name,
    members: (adv ?? []).filter((r) => r.book_id === b.id && r.user_id !== uid).reduce((n, r) => n + (r.kind === "lend" ? 1 : -1) * Number(r.amount), 0),
    loans:
      (loans.get(b.id) ?? 0) +
      ledger.filter((d) => d.book_id === b.id && d.side === "debt").reduce((n, d) => n + d.value, 0) +
      unpaid.filter((p) => p.book_id === b.id).reduce((n, p) => n + p.total, 0),
    claims: ledger.filter((d) => d.book_id === b.id && d.side === "asset").reduce((n, d) => n + d.value, 0),
    capital: Math.max(0, (others.get(b.id) ?? 0) + (adv ?? []).filter((r) => r.book_id === b.id && r.user_id !== uid && r.kind === "capital").reduce((n, r) => n + Number(r.amount), 0)),
    held: (holds.data ?? []).filter((r) => r.book_id === b.id).reduce((n, r) => n + (r.kind === "hold" ? 1 : -1) * Number(r.amount), 0),
  }));
}
export const getBizDebts = cache(getBizDebtsRaw);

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

/** Sisa uang lewat yang masih dipegang: "" = Pribadi, selain itu id buku (SQL 157). Diterima dikurangi yang diteruskan. */
async function getPassRaw(): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (isDemoMode) return new Map([["", 400_000]]);
  const [supabase, me] = await Promise.all([createClient(), getMe()]);
  const uid = me.user?.id ?? "";
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase.from("fin_transactions").select("user_id, kind, amount, book_id").eq("category", PASS).order("created_at").order("id").range(i, i + PAGE - 1);
    if (error) break;
    for (const t of (data ?? []) as { user_id: string; kind: string; amount: number; book_id: string | null }[]) {
      // Pindah dana selalu dari kantong pribadi pencatatnya ke kas usaha: hanya mengurangi uang lewat di Pribadi-nya.
      const key = t.kind === "transfer" ? "" : (t.book_id ?? "");
      if (key === "" && t.user_id !== uid) continue;
      out.set(key, (out.get(key) ?? 0) + (t.kind === "in" ? 1 : -1) * Number(t.amount));
    }
    if ((data ?? []).length < PAGE) break;
  }
  for (const [k, v] of out) if (v <= 0) out.delete(k);
  return out;
}
export const getPass = cache(getPassRaw);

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
  /** Talangan + pinjaman saya yang belum dikembalikan buku. */
  receivable: number;
  talangan: number;
  pinjaman: number;
  /** Nilai modal saya di usaha. Di usaha sendiri dibatasi uang yang masih ada (lib/equity.ts), jadi tidak dobel saat dibelanjakan atau diambil. */
  capital: number;
  /** Modal yang tercatat disetor, dikurangi yang sudah dikembalikan. */
  capitalPaid: number;
  /** Uang yang dipinjam orang lain (Tagihan & Piutang, SQL 037). */
  lent: number;
  /** Nilai project yang belum dibayar klien (SQL 033). */
  projectDue: number;
  invest: number;
  other: number;
  debt: number;
  /** Uang usaha/buku yang masih saya pegang di kantong pribadi (SQL 071): bukan milik pribadi. */
  held: number;
  /** Uang lewat yang masih di kantong pribadi (SQL 157): milik orang lain. */
  pass: number;
  net: number;
  bizCash: number;
  /**
   * Termasuk kas usaha milik saya. Talangan, pinjaman, dan modal saya di usaha itu saling hapus dengan kasnya,
   * jadi uang yang sama tidak terhitung dua kali. Utang usaha ke orang lain dan modal orang lain dikurangkan.
   */
  total: number;
  investCost: number;
};

async function getNetWorthRaw(): Promise<NetWorth> {
  const [pockets, books, parts, capitals, held, { assets }, due, bizDebts, passes] = await Promise.all([getPockets(), getBooks(), getAdvanceParts(), getCapital(), getHolds(), getAssets(), getProjectDue(), getBizDebts(), getPass()]);
  const total = (list: Iterable<number>) => [...list].reduce((n, v) => n + v, 0);
  const mine = new Set(books.filter((b) => b.mine && b.kind === "business" && !b.managed).map((b) => b.id));
  const cash = pockets.filter((p) => !p.book_id && p.own !== false).reduce((n, p) => n + p.balance, 0);
  const bizCash = heldBalance(pockets.filter((p) => p.book_id && mine.has(p.book_id)));
  const talangan = total([...parts.values()].map((p) => p.talangan));
  const pinjaman = total([...parts.values()].map((p) => p.pinjaman));
  const receivable = talangan + pinjaman;
  // Usaha sendiri: modal dinilai sebesar uang yang masih ada. Usaha orang lain / hanya dikelola: sebesar yang disetor.
  const debtsOf = new Map(bizDebts.map((b) => [b.book_id, b]));
  const own = [...mine].map((id) => {
    const d = debtsOf.get(id);
    return { id, ...ownBookWorth({ cash: heldBalance(pockets.filter((p) => p.book_id === id)), held: held.get(id) ?? 0, heldOthers: (d?.held ?? 0) + (d?.claims ?? 0), debt: (d?.members ?? 0) + (d?.loans ?? 0) + (passes.get(id) ?? 0), advance: parts.get(id)?.left ?? 0, capital: capitals.get(id) ?? 0, othersCapital: d?.capital ?? 0 }) };
  });
  const capitalPaid = total(capitals.values());
  const capital = total([...capitals.entries()].filter(([k]) => !mine.has(k)).map(([, v]) => v)) + total(own.map((b) => b.capital));
  const sum = (g: string) => assets.filter((a) => groupOf(a) === g).reduce((n, a) => n + nowValue(a), 0);
  const invest = sum("invest");
  const lent = assets.filter((a) => a.kind === "receivable").reduce((n, a) => n + nowValue(a), 0);
  const other = sum("asset") - lent;
  const debt = sum("debt");
  const projectDue = isDemoMode ? 0 : due.left;
  // Uang buku yang saya pegang ada di saldo pribadi, tapi bukan milik saya: dikurangkan (tidak dihitung dua kali).
  const heldSum = [...held.values()].reduce((n, v) => n + v, 0);
  const pass = passes.get("") ?? 0;
  const net = cash + receivable + capital + lent + projectDue + invest + other - debt - heldSum - pass;
  const investCost = assets.filter((a) => groupOf(a) === "invest").reduce((n, a) => n + a.cost, 0);
  return { cash, receivable, talangan, pinjaman, capital, capitalPaid, lent, projectDue, invest, other, debt, held: heldSum, pass, net, bizCash, total: net + total(own.map((b) => b.rest)), investCost };
}
export const getNetWorth = cache(getNetWorthRaw);

/** Talangan & pinjaman semua anggota di satu buku (untuk pemilik/pengelola): utang buku ke siapa, berapa. */
export async function getBookAdvances(bookId: string): Promise<({ user_id: string; name: string; me: boolean } & AdvParts)[]> {
  if (isDemoMode) return [{ user_id: "demo", name: "Anda", talangan: 350_000, pinjaman: 0, left: 350_000, me: true }];
  const [supabase, me] = await Promise.all([createClient(), getMe()]);
  const [rows, { data: people }] = await Promise.all([advRows({ books: [bookId] }), supabase.rpc("fin_book_people", { p_book: bookId })]);
  const by = new Map<string, AdvDb[]>();
  for (const r of rows ?? []) by.set(r.user_id, [...(by.get(r.user_id) ?? []), r]);
  const names = new Map(((people ?? []) as { user_id: string; full_name: string | null }[]).map((p) => [p.user_id, (p.full_name ?? "Anggota").split(" ")[0]]));
  return [...by.entries()]
    .map(([uid, list]) => ({ user_id: uid, name: uid === me.user?.id ? "Anda" : names.get(uid) ?? "Anggota", ...toParts(list), me: uid === me.user?.id }))
    .filter((p) => p.left > 0)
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
    rows = error ? [] : ((data ?? []) as Debt[]).map((r) => ({ ...r, value: Number(r.value), installment: r.installment == null ? null : Number(r.installment) }));
  }
  // Buku usaha/keluarga/kas yang saya kelola (SQL 132) + tanggal gajian yang belum dibayar.
  const [{ list: ledger }, unpaid, books] = await Promise.all([getBookDebts(), getPayrollUnpaid(), getBooks()]);
  const mine = new Set(books.filter((b) => b.mine).map((b) => b.id));
  const list = [...rows, ...ledger, ...unpaid.filter((p) => mine.has(p.book_id)).map(payrollAsDebt)]
    .map((d) => ({ ...d, due: nextDue(d, today) ?? "" }))
    .filter((d) => d.due && daysBetween(today, d.due) <= days)
    .sort((a, b) => a.due.localeCompare(b.due));
  const sum = (lend: boolean) => list.filter((d) => (d.kind === "receivable") === lend).reduce((n, d) => n + dueAmount(d), 0);
  return { list, owe: sum(false), lend: sum(true) };
}
export const getDueSoon = cache(getDueSoonRaw);
