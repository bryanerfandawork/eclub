import "server-only";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { todayJakarta } from "./format";
import { heldBalance, trackedBalance } from "./pockets";
import { BOOK_EMOJI, catInfo, isAdvance, isFlow, isHold, MOVE, setEffect, type Tx } from "./finance";
import { getBooks, getCustomCats, getPockets, getViewTxs } from "./finance-server";

const REVENUE = ["penjualan", "jasa", "lain"];
const COGS = ["bahan"];
const NON_PL_OUT = ["cicilan"];

/** Laba rugi satu kumpulan kantong (buku usaha). set null = dompet Usaha cara lama. */
export function pl(txs: Tx[], set: Set<string> | null) {
  const inSet = (t: Tx) => (set ? !!t.pocket_id && set.has(t.pocket_id) : t.wallet === "business");
  const biz = set ? txs : txs.filter((t) => t.wallet === "business" || t.to_wallet === "business");
  const sum = (f: (t: Tx) => boolean) => biz.filter(f).reduce((s, t) => s + t.amount, 0);
  const eff = (t: Tx) => (set ? setEffect(t, set) : t.wallet === "business" && t.to_wallet !== "business" ? -1 : t.to_wallet === "business" && t.wallet !== "business" ? 1 : 0);
  // Pindah antar kantong dihitung sendiri (moveIn/moveOut): bukan modal, bukan gaji diri.
  const own = (t: Tx) => t.kind === "transfer" && !isAdvance(t.category) && !isHold(t.category) && t.category !== MOVE.key && t.category !== "modal_kembali";
  const tOut = (t: Tx) => own(t) && eff(t) < 0;
  const tIn = (t: Tx) => own(t) && eff(t) > 0;
  const revenue = new Map<string, number>();
  const opex = new Map<string, number>();
  for (const t of biz) {
    if (t.kind === "in" && inSet(t) && REVENUE.includes(t.category)) revenue.set(t.category, (revenue.get(t.category) ?? 0) + t.amount);
    if (t.kind === "out" && inSet(t) && isFlow(t.category) && !COGS.includes(t.category) && !NON_PL_OUT.includes(t.category)) opex.set(t.category, (opex.get(t.category) ?? 0) + t.amount);
  }
  const rev = [...revenue.values()].reduce((a, b) => a + b, 0);
  const cogs = sum((t) => t.kind === "out" && inSet(t) && COGS.includes(t.category));
  const op = [...opex.values()].reduce((a, b) => a + b, 0);
  return {
    revenue: [...revenue.entries()].sort((a, b) => b[1] - a[1]),
    opex: [...opex.entries()].sort((a, b) => b[1] - a[1]),
    rev,
    cogs,
    gross: rev - cogs,
    op,
    net: rev - cogs - op,
    owner: sum(tOut),
    capitalIn: sum((t) => tIn(t) || (t.kind === "in" && inSet(t) && t.category === "modal")),
    /** Modal yang diambil kembali oleh pemberi modal. */
    capitalOut: sum((t) => t.category === "modal_kembali" && (t.kind === "transfer" ? eff(t) < 0 : inSet(t))),
    /** Pinjaman usaha dari bank/orang lain & pembayaran pokoknya. */
    bankIn: sum((t) => t.kind === "in" && inSet(t) && t.category === "pinjaman_masuk"),
    bankOut: sum((t) => t.kind === "out" && inSet(t) && t.category === "bayar_pinjaman"),
    moveIn: sum((t) => t.kind === "transfer" && t.category === MOVE.key && eff(t) > 0),
    moveOut: sum((t) => t.kind === "transfer" && t.category === MOVE.key && eff(t) < 0),
    debt: sum((t) => t.kind === "out" && inSet(t) && NON_PL_OUT.includes(t.category)),
    advanceIn: sum((t) => t.kind === "transfer" && t.category === "talangan" && eff(t) > 0),
    /** Uang pribadi yang dipinjamkan ke kas usaha. */
    loanIn: sum((t) => t.kind === "transfer" && t.category === "pinjam_usaha" && eff(t) > 0),
    advanceOut: sum((t) => (t.kind === "transfer" && t.category === "talangan_kembali" && eff(t) < 0) || (t.kind === "out" && inSet(t) && t.category === "talangan_ganti")),
    /** Pemasukan yang uangnya diterima di kantong pribadi pemilik/pengelola (SQL 071) & setorannya. */
    holdOut: sum((t) => t.kind === "transfer" && t.category === "titipan" && eff(t) < 0),
    holdIn: sum((t) => t.kind === "transfer" && t.category === "titipan_setor" && eff(t) > 0),
  };
}
export type PL = ReturnType<typeof pl>;

export type Scope = { key: string; label: string; business: boolean; fund?: boolean; emoji: string; ids: string[]; /** Uang yang dipegang. */ balance: number; /** Kantong "hanya dicatat" (SQL 114): ikut arus kas & laba rugi, di luar neraca. */ trackedIds: string[]; tracked: number };

/** Pilihan laporan: Pribadi + buku yang boleh saya kelola. */
export async function getScopes(): Promise<Scope[]> {
  const [pockets, books] = await Promise.all([getPockets(), getBooks()]);
  const sum = (ids: string[]) => heldBalance(pockets.filter((p) => ids.includes(p.id)));
  const personal = pockets.filter((p) => !p.book_id && p.own !== false).map((p) => p.id);
  const out: Scope[] = [{ key: "", label: "Pribadi", business: false, emoji: "🙂", ids: personal, balance: sum(personal), trackedIds: [], tracked: 0 }];
  for (const b of books.filter((x) => x.status === "active" && x.role !== "recorder")) {
    const ids = pockets.filter((p) => p.book_id === b.id).map((p) => p.id);
    const noted = pockets.filter((p) => p.book_id === b.id && p.tracked_only);
    out.push({ trackedIds: noted.map((p) => p.id), tracked: trackedBalance(noted), key: b.id, label: b.name, business: b.kind === "business", fund: b.kind === "fund", emoji: BOOK_EMOJI[b.kind], ids, balance: sum(ids) });
  }
  return out;
}

/** Periode: "YYYY-MM" (bulan) atau "YYYY" (setahun). */
export function periodRange(p: string) {
  if (/^\d{4}$/.test(p)) return { from: `${p}-01-01`, to: `${Number(p) + 1}-01-01`, label: `Tahun ${p}` };
  const [y, m] = p.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return { from: `${p}-01`, to: `${next}-01`, label: new Date(p + "-01T00:00:00").toLocaleDateString("id-ID", { month: "long", year: "numeric" }) };
}

/** Semua catatan kumpulan kantong sejak tanggal tertentu (untuk saldo awal & periode). */
export async function txsSince(ids: string[], from: string): Promise<Tx[]> {
  if (!ids.length) return [];
  if (isDemoMode) {
    const months = new Set<string>();
    for (let i = 0; i < 13; i++) {
      const d = new Date(todayJakarta().slice(0, 7) + "-01T00:00:00Z");
      d.setUTCMonth(d.getUTCMonth() - i);
      months.add(d.toISOString().slice(0, 7));
    }
    const all = (await Promise.all([...months].map((m) => getViewTxs(m, ids.join(","))))).flat();
    return all.filter((t) => t.tx_date >= from);
  }
  const supabase = await createClient();
  const list = ids.join(",");
  // Supabase membatasi 1.000 baris per permintaan: ambil per halaman supaya saldo periode panjang tetap benar.
  const out: Tx[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await supabase.from("fin_transactions").select("*").gte("tx_date", from).or(`pocket_id.in.(${list}),to_pocket_id.in.(${list})`).order("tx_date").order("id").range(i, i + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as Tx[]));
    if ((data ?? []).length < 1000) return out.map((x) => ({ ...x, amount: Number(x.amount) }));
  }
}

export type Line = { label: string; amount: number };
export type CashFlow = { opening: number; closing: number; /** Bagian saldo akhir di kantong "hanya dicatat". null = tidak ada kantong seperti itu. */ closingTracked: number | null; operating: Line[]; investing: Line[]; financing: Line[]; opNet: number; invNet: number; finNet: number; txs: Tx[] };

/** Laporan arus kas sederhana: saldo awal, operasional, investasi, pendanaan, saldo akhir. */
export async function cashFlow(scope: Scope, period: string): Promise<CashFlow> {
  const { from, to } = periodRange(period);
  return cashFlowRange(scope, from, to);
}

/** Arus kas untuk rentang tanggal bebas: from (termasuk) … to (tidak termasuk), format YYYY-MM-DD. */
export async function cashFlowRange(scope: Scope, from: string, to: string): Promise<CashFlow> {
  const set = new Set(scope.ids);
  const since = await txsSince(scope.ids, from);
  const after = since.filter((t) => t.tx_date >= to).reduce((n, t) => n + setEffect(t, set), 0);
  const txs = since.filter((t) => t.tx_date < to);
  const closing = scope.balance + scope.tracked - after;
  const noted = new Set(scope.trackedIds);
  const closingTracked = noted.size ? scope.tracked - since.filter((t) => t.tx_date >= to).reduce((n, t) => n + setEffect(t, noted), 0) : null;
  const add = (m: Map<string, number>, k: string, v: number) => v && m.set(k, (m.get(k) ?? 0) + v);
  const userCats = await getCustomCats();
  const op = new Map<string, number>(), inv = new Map<string, number>(), fin = new Map<string, number>();
  for (const t of txs) {
    const v = setEffect(t, set);
    if (!v) continue;
    const c = catInfo(t, userCats);
    const label = `${c.emoji} ${c.label}`;
    if (t.kind !== "transfer" && isFlow(t.category)) add(op, label, v);
    else if (t.category === "aset_beli" || t.category === "aset_jual") add(inv, label, v);
    else add(fin, label, v);
  }
  const lines = (m: Map<string, number>) => [...m.entries()].map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount);
  const total = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  const opNet = total(op), invNet = total(inv), finNet = total(fin);
  return { opening: closing - opNet - invNet - finNet, closing, closingTracked, operating: lines(op), investing: lines(inv), financing: lines(fin), opNet, invNet, finNet, txs };
}

export type Report = { scope: Scope; period: string; label: string; cf: CashFlow; pl: PL | null };

export async function buildReport(scopeKey: string, period: string): Promise<{ report: Report; scopes: Scope[] }> {
  const scopes = await getScopes();
  const scope = scopes.find((s) => s.key === scopeKey) ?? scopes[0];
  const cf = await cashFlow(scope, period);
  return { report: { scope, period, label: periodRange(period).label, cf, pl: scope.business ? pl(cf.txs, new Set(scope.ids)) : null }, scopes };
}
