import "server-only";
import { splitAdvances } from "./advance-split";
import { getCapitalLog, type Capital } from "./claim-server";
import { catInfo, isFlow, PASS, setEffect, type Tx } from "./finance";
import { cashFlowRange, pl, type CashFlow, type PL, type Scope } from "./finance-report";
import { getCustomCats } from "./finance-server";
import { getPayrollUnpaid } from "./book-debts-server";
import { periodLabel } from "./payroll";
import { todayJakarta } from "./format";
import { getMe } from "./me";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";

/** Catatan di balik satu angka. amount bertanda: + menambah angkanya, - mengurangi. */
export type Rec = { id: string; date: string; title: string; amount: number };
export type Party = { key: string; name: string; me: boolean; sub: string; left: number; rows: Rec[] };
export type BookSummary = {
  cf: CashFlow;
  pl: PL | null;
  in: { total: number; cats: { label: string; amount: number }[]; rows: Rec[] };
  out: { total: number; cats: { label: string; amount: number }[]; rows: Rec[] };
  /** Uang yang menggerakkan saldo tapi bukan pemasukan/pengeluaran: modal, pinjaman, talangan, pindah dana. */
  other: { total: number; lines: { label: string; amount: number }[] };
  capital: Capital | null;
  debts: Party[];
  claims: Party[];
};

const PAGE = 1000;
const wib = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const newest = (a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date);

type Ledger = { id: string; user_id: string; kind: string; amount: number; created_at: string; tx: { tx_date: string; category: string; note: string | null } | null };

async function ledger(table: "fin_advances" | "fin_holds", bookId: string): Promise<Ledger[]> {
  const supabase = await createClient();
  const out: Ledger[] = [];
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase.from(table).select("id, user_id, kind, amount, created_at, tx:fin_transactions(tx_date, category, note)").eq("book_id", bookId).order("created_at").order("id").range(i, i + PAGE - 1);
    if (error) return out;
    out.push(...((data ?? []) as unknown as Ledger[]));
    if ((data ?? []).length < PAGE) return out;
  }
}

/** Pinjaman usaha dari bank/orang lain sampai sebelum tanggal `to`. */
async function outsideLoans(bookId: string, to: string): Promise<Rec[]> {
  const supabase = await createClient();
  const out: Rec[] = [];
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase.from("fin_transactions").select("id, tx_date, category, note, amount").eq("book_id", bookId).in("category", ["pinjaman_masuk", "bayar_pinjaman"]).lt("tx_date", to).order("tx_date").order("id").range(i, i + PAGE - 1);
    if (error) return out;
    for (const t of data ?? []) out.push({ id: String(t.id), date: String(t.tx_date), title: (t.note as string | null) || (t.category === "pinjaman_masuk" ? "Pinjaman diterima" : "Pokok dibayar"), amount: (t.category === "pinjaman_masuk" ? 1 : -1) * Number(t.amount) });
    if ((data ?? []).length < PAGE) return out;
  }
}

/** Uang lewat di buku ini: diterima (+) dan diteruskan (-). */
async function passRows(bookId: string, to: string): Promise<Rec[]> {
  const supabase = await createClient();
  const out: Rec[] = [];
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase.from("fin_transactions").select("id, tx_date, kind, note, amount").eq("book_id", bookId).eq("category", PASS).neq("kind", "transfer").lt("tx_date", to).order("tx_date").order("id").range(i, i + PAGE - 1);
    if (error) return out;
    for (const t of data ?? []) out.push({ id: String(t.id), date: String(t.tx_date), title: (t.note as string | null) || (t.kind === "out" ? "Diteruskan" : "Diterima"), amount: (t.kind === "out" ? -1 : 1) * Number(t.amount) });
    if ((data ?? []).length < PAGE) return out;
  }
}

type DebtRow = { id: string; side: "owe" | "lend"; name: string; party_name: string | null; amount: number; start_date: string; pays: { id: string; kind: string; amount: number; pay_date: string }[] };
/** Utang & piutang buku (SQL 132) pada posisi sebelum tanggal `to`: jumlah awal dikurangi yang sudah dibayar saat itu. */
async function bookDebts(bookId: string, to: string): Promise<{ side: "owe" | "lend"; party: Party }[]> {
  const supabase = await createClient();
  const out: { side: "owe" | "lend"; party: Party }[] = [];
  for (let i = 0; ; i += PAGE) {
    const { data, error } = await supabase.from("fin_book_debts").select("id, side, name, party_name, amount, start_date, pays:fin_book_debt_pays(id, kind, amount, pay_date)").eq("book_id", bookId).lt("start_date", to).order("start_date").order("id").range(i, i + PAGE - 1);
    if (error) return out;
    for (const d of (data ?? []) as unknown as DebtRow[]) {
      const pays = d.pays.filter((p) => p.pay_date < to);
      const left = Number(d.amount) - pays.reduce((n, p) => n + Number(p.amount), 0);
      if (left <= 0) continue;
      const rows = [{ id: d.id, date: d.start_date, title: d.name, amount: Number(d.amount) }, ...pays.map((p) => ({ id: p.id, date: p.pay_date, title: p.kind === "pay" ? (d.side === "owe" ? "Dibayar" : "Diterima") : "Sisa disesuaikan", amount: -Number(p.amount) }))];
      out.push({ side: d.side, party: { key: `d-${d.id}`, name: d.party_name || d.name, me: false, sub: d.party_name ? d.name : d.side === "owe" ? "Belum dibayar" : "Belum diterima", left, rows: rows.sort(newest) } });
    }
    if ((data ?? []).length < PAGE) return out;
  }
}

/**
 * Ringkasan satu buku. Uang masuk & keluar dihitung selama periode; saldo, modal, utang, dan piutang adalah posisi di akhir periode.
 * from termasuk, to tidak termasuk (YYYY-MM-DD).
 */
export async function getBookSummary(scope: Scope, from: string, to: string): Promise<BookSummary> {
  const set = new Set(scope.ids);
  const [cf, cats, capital] = await Promise.all([cashFlowRange(scope, from, to), getCustomCats(), scope.business ? getCapitalLog(scope.key, to) : null]);
  const side = (sign: 1 | -1) => {
    const by = new Map<string, number>();
    const rows: Rec[] = [];
    let total = 0;
    for (const t of cf.txs as Tx[]) {
      if (t.kind === "transfer" || !isFlow(t.category) || Math.sign(setEffect(t, set)) !== sign) continue;
      const c = catInfo(t, cats);
      const label = `${c.emoji} ${c.label}`;
      total += t.amount;
      by.set(label, (by.get(label) ?? 0) + t.amount);
      rows.push({ id: t.id, date: t.tx_date, title: t.note || c.label, amount: t.amount });
    }
    return { total, cats: [...by.entries()].map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount), rows: rows.sort(newest) };
  };
  const debts: Party[] = [];
  const claims: Party[] = [];
  if (isDemoMode) {
    debts.push({ key: "demo", name: "Anda", me: true, sub: "Talangan", left: 350_000, rows: [{ id: "d1", date: todayJakarta(), title: "Token listrik toko", amount: 350_000 }] });
  } else {
    const [supabase, me] = await Promise.all([createClient(), getMe()]);
    const [ledgerDebts, unpaid, adv, holds, loans, { data: people }] = await Promise.all([bookDebts(scope.key, to), getPayrollUnpaid(), ledger("fin_advances", scope.key), ledger("fin_holds", scope.key), outsideLoans(scope.key, to), supabase.rpc("fin_book_people", { p_book: scope.key })]);
    for (const d of ledgerDebts) (d.side === "owe" ? debts : claims).push(d.party);
    // Gaji yang belum dibayar hanya dihitung untuk posisi hari ini, langsung dari Penggajian.
    if (to > todayJakarta()) for (const p of unpaid.filter((x) => x.book_id === scope.key)) debts.push({ key: `g-${p.run_id}`, name: "Karyawan", me: false, sub: `Gaji ${periodLabel(p.period)} belum dibayar (${p.people} orang)`, left: p.total, rows: [{ id: p.run_id, date: p.due_date ?? todayJakarta(), title: `Gaji ${periodLabel(p.period)}`, amount: p.total }] });
    const names = new Map(((people ?? []) as { user_id: string; full_name: string | null }[]).map((p) => [p.user_id, (p.full_name ?? "Anggota").split(" ")[0]]));
    const uid = me.user?.id;
    const group = (list: Ledger[]) => {
      const by = new Map<string, (Ledger & { date: string })[]>();
      for (const r of list) {
        const date = r.tx?.tx_date ?? wib(r.created_at);
        if (date < to) by.set(r.user_id, [...(by.get(r.user_id) ?? []), { ...r, date }]);
      }
      return [...by.entries()].map(([id, rows]) => ({ id, me: id === uid, name: id === uid ? "Anda" : names.get(id) ?? "Anggota", rows }));
    };
    const loan = (r: Ledger) => r.tx?.category === "pinjam_usaha";
    const MINUS: Record<string, string> = { repay: "Dikembalikan", capital: "Dijadikan modal", offset: "Dipotong uang yang dipegang", deposit: "Disetor", draw: "Dianggap sudah diambil" };
    for (const g of group(adv)) {
      const p = splitAdvances(g.rows.map((r) => ({ kind: r.kind, amount: Number(r.amount), loan: loan(r) })));
      if (p.left <= 0) continue;
      debts.push({
        key: g.id, name: g.name, me: g.me, left: p.left,
        sub: [p.talangan ? "Talangan" : "", p.pinjaman ? "Pinjaman" : ""].filter(Boolean).join(" & "),
        rows: g.rows.map((r) => ({ id: r.id, date: r.date, title: r.kind === "lend" ? r.tx?.note || (loan(r) ? "Pinjaman" : "Talangan") : MINUS[r.kind] ?? r.kind, amount: (r.kind === "lend" ? 1 : -1) * Number(r.amount) })).sort(newest),
      });
    }
    const loanLeft = loans.reduce((n, r) => n + r.amount, 0);
    if (loanLeft > 0) debts.push({ key: "ext", name: "Bank / orang lain", me: false, sub: "Pinjaman usaha", left: loanLeft, rows: loans.sort(newest) });
    for (const g of group(holds)) {
      const left = g.rows.reduce((n, r) => n + (r.kind === "hold" ? 1 : -1) * Number(r.amount), 0);
      if (left > 0)
        claims.push({ key: g.id, name: g.name, me: g.me, left, sub: "Uang buku ini di kantong pribadi, belum disetor", rows: g.rows.map((r) => ({ id: r.id, date: r.date, title: r.kind === "hold" ? r.tx?.note || "Diterima di kantong pribadi" : MINUS[r.kind] ?? r.kind, amount: (r.kind === "hold" ? 1 : -1) * Number(r.amount) })).sort(newest) });
    }
  }
  // Uang lewat yang belum diteruskan (SQL 157): milik orang lain, jadi kewajiban buku pada posisi sebelum tanggal `to`.
  const pass = isDemoMode ? [] : await passRows(scope.key, to);
  const passLeft = pass.reduce((n, r) => n + r.amount, 0);
  if (passLeft > 0) debts.push({ key: "lewat", name: "Uang lewat", me: false, sub: "Milik orang lain, belum diteruskan", left: passLeft, rows: pass.sort(newest) });
  const order = (a: Party, b: Party) => Number(b.me) - Number(a.me) || b.left - a.left;
  return {
    cf, capital,
    pl: scope.business ? pl(cf.txs, set) : null,
    in: side(1), out: side(-1),
    other: { total: cf.invNet + cf.finNet, lines: [...cf.financing, ...cf.investing] },
    debts: debts.sort(order), claims: claims.sort(order),
  };
}
