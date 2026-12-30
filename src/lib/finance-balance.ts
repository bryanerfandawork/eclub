import "server-only";
import { getBookTotals } from "./book-debts-server";
import { getCapitalLog } from "./claim-server";
import { daysBetween, nextDue, type Debt } from "./debts";
import type { Line, Scope } from "./finance-report";
import { todayJakarta } from "./format";
import { KINDS, groupOf, nowValue } from "./networth";
import { getAssets, getBizLoans, getBookAdvances, getBookHolds, getNetWorth, getPass } from "./networth-server";

/** Umur piutang: berapa lama uang yang belum diterima sudah lewat jatuh tempo. */
export type Aging = { total: number; buckets: Line[] };
export type Balance = {
  assets: Line[];
  /** Angka positif = kewajiban. */
  debts: Line[];
  totalAssets: number;
  totalDebts: number;
  net: number;
  netLabel: string;
  aging: Aging;
  notes: string[];
};

const sum = (l: Line[]) => l.reduce((n, x) => n + x.amount, 0);
const rp = (n: number) => `Rp${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;

function aging(list: Debt[]): Aging {
  const today = todayJakarta();
  const b = [0, 0, 0, 0];
  for (const d of list) {
    const due = nextDue(d, today);
    const late = due ? daysBetween(due, today) : 0;
    b[late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : 3] += d.value;
  }
  const names = ["Belum jatuh tempo", "Lewat 1-30 hari", "Lewat 31-60 hari", "Lewat di atas 60 hari"];
  return { total: b.reduce((x, y) => x + y, 0), buckets: names.map((label, i) => ({ label, amount: b[i] })) };
}

/**
 * Neraca per hari ini: aset = kewajiban + milik sendiri. Dipakai halaman Laporan, Excel, dan PDF supaya angkanya sama.
 * Uang lewat (SQL 157) selalu kewajiban, tidak pernah dihitung milik sendiri.
 */
export async function getBalance(scope: Scope): Promise<Balance> {
  const line = (label: string, amount: number): Line[] => (amount ? [{ label, amount }] : []);
  if (scope.key === "") {
    const [nw, { assets: list }] = await Promise.all([getNetWorth(), getAssets()]);
    const own = list.filter((a) => groupOf(a) !== "debt"), owe = list.filter((a) => groupOf(a) === "debt");
    const assets = [
      { label: "Uang di kantong", amount: nw.cash },
      ...line("Talangan yang belum dikembalikan usaha", nw.talangan),
      ...line("Pinjaman ke usaha", nw.pinjaman),
      ...line("Modal saya di usaha", nw.capital),
      ...line("Piutang project (belum dibayar klien)", nw.projectDue),
      ...own.map((a) => ({ label: `${KINDS[a.kind].emoji} ${a.name}`, amount: nowValue(a) })),
    ];
    const debts = [
      ...owe.map((a) => ({ label: `${KINDS[a.kind].emoji} ${a.name}`, amount: nowValue(a) })),
      ...line("Uang lewat yang belum diteruskan", nw.pass),
      ...line("Uang usaha di kantong pribadi (belum disetor)", nw.held),
    ];
    return { assets, debts, totalAssets: sum(assets), totalDebts: sum(debts), net: nw.net, netLabel: "Kekayaan bersih", aging: aging(own.filter((a) => a.kind === "receivable") as Debt[]), notes: [] };
  }
  // Utang buku ke semua anggota yang menalangi, bukan hanya ke yang membuka laporan.
  // Uang buku yang masih dipegang anggota di kantong pribadi (SQL 071) = piutang buku.
  const [t, advs, holds, loans, pass, capital] = await Promise.all([getBookTotals(scope.key), getBookAdvances(scope.key), getBookHolds(scope.key), getBizLoans([scope.key]), getPass(), scope.business ? getCapitalLog(scope.key) : null]);
  const assets = [
    { label: "Kas & rekening", amount: scope.balance },
    ...holds.map((h) => ({ label: `Uang buku di kantong pribadi ${h.name} (belum disetor)`, amount: h.left })),
    ...t.list.filter((d) => d.side === "asset").map((d) => ({ label: `Piutang: ${d.name}`, amount: d.value })),
  ];
  const debts = [
    ...t.list.filter((d) => d.side === "debt").map((d) => ({ label: `Utang: ${d.name}`, amount: d.value })),
    ...line("Gaji belum dibayar", t.payroll),
    ...advs.flatMap((a) => [...line(`Utang ke ${a.name} (talangan)`, a.talangan), ...line(`Utang ke ${a.name} (pinjaman)`, a.pinjaman)]),
    ...line("Pinjaman usaha (bank / orang lain)", loans.get(scope.key) ?? 0),
    ...line("Uang lewat yang belum diteruskan", pass.get(scope.key) ?? 0),
  ];
  const totalAssets = sum(assets), totalDebts = sum(debts);
  const notes: string[] = [];
  if (scope.fund) notes.push("Uang di buku ini adalah titipan, bukan milik pribadi pengelola.");
  if (capital?.total) notes.push(`Modal yang disetor: ${capital.byPerson.map((p) => `${p.name} ${rp(p.amount)}`).join(", ")}.`);
  if (scope.trackedIds.length) notes.push(`Di luar neraca: ${rp(scope.tracked)} di kantong yang hanya dicatat, karena uangnya dipegang orang lain.`);
  if (scope.business) notes.push("Nilai stok barang tidak masuk neraca, karena belanja stok sudah dicatat sebagai biaya saat dibeli. Nilainya ada di Bisnisku, Stok.");
  return { assets, debts, totalAssets, totalDebts, net: totalAssets - totalDebts, netLabel: scope.fund ? "Dana titipan yang dikelola" : scope.business ? "Kekayaan bersih usaha (modal dan laba)" : "Kekayaan bersih", aging: aging(t.list.filter((d) => d.side === "asset")), notes };
}
