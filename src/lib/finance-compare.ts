import type { PL } from "./finance-report";
import type { Story } from "./finance-story";

/** Satu baris perbandingan: periode ini, periode sebelumnya, selisih. good = naik itu baik (pendapatan, laba). */
export type CompareRow = { label: string; now: number; before: number; good: boolean; bold?: boolean };

export function comparePl(a: PL, b: PL): CompareRow[] {
  return [
    { label: "Pendapatan", now: a.rev, before: b.rev, good: true },
    { label: "Biaya bahan (HPP)", now: a.cogs, before: b.cogs, good: false },
    { label: "Laba kotor", now: a.gross, before: b.gross, good: true, bold: true },
    { label: "Biaya operasional", now: a.op, before: b.op, good: false },
    { label: "Laba bersih", now: a.net, before: b.net, good: true, bold: true },
  ];
}

export function compareStory(a: Story, b: Story): CompareRow[] {
  return [
    { label: "Pemasukan", now: a.income.total, before: b.income.total, good: true },
    { label: "Pengeluaran", now: a.expense.total, before: b.expense.total, good: false },
    { label: "Sisa pemasukan", now: a.income.total - a.expense.total, before: b.income.total - b.expense.total, good: true, bold: true },
  ];
}
