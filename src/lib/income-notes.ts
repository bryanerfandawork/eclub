import { catInfo, isFlow, isPay, setEffect, type CustomCat, type Tx } from "./finance";
import type { Expense, IncomeKind, Source } from "./income";

/**
 * Peta Income dari catatan Keuangan (Ridha, 31 Des 2026): tidak mengetik penghasilan dua kali.
 * Hanya buku Pribadi. Uang usaha baru dihitung saat diambil sebagai gaji diri, supaya tidak terhitung dua kali.
 */
export type NoteLine = { key: string; label: string; emoji: string; amount: number };
export type NoteMonth = { month: string; count: number; income: number; expense: number; /** Ditabung untuk mimpi: bukan pengeluaran. */ saved: number; in: NoteLine[]; out: NoteLine[] };
/** notes = rata-rata bulan yang sudah lengkap · estimate = taksiran yang diketik · running = bulan berjalan, sementara. */
export type IncomeBasis = "notes" | "estimate" | "running";

const SAVING = "tabungan";
/** Berapa bulan lengkap terakhir yang dirata-rata. */
const AVG_MONTHS = 3;

/** Jenis bawaan tiap sumber. Gaji dari usaha sendiri = usaha tambahan bila ada gaji lain. */
export function kindOf(key: string, kinds: Record<string, IncomeKind>, hasSalary: boolean): IncomeKind {
  if (kinds[key]) return kinds[key];
  if (key === "investasi") return "passive";
  if (key === "sampingan") return "massive";
  if (key === "gaji_diri") return hasSalary ? "massive" : "active";
  return "active";
}

/** months: "YYYY-MM", lama ke baru. ids = kantong Pribadi sendiri. */
export function buildNotes(txs: Tx[], ids: Set<string>, months: string[], custom: CustomCat[]): NoteMonth[] {
  return months.map((month) => {
    const inn = new Map<string, NoteLine>();
    const out = new Map<string, NoteLine>();
    let count = 0;
    let saved = 0;
    const add = (m: Map<string, NoteLine>, t: Tx) => {
      const c = catInfo({ ...t, book_id: null }, custom);
      const row = m.get(t.category) ?? { key: t.category, label: c.label, emoji: c.emoji, amount: 0 };
      row.amount += t.amount;
      m.set(t.category, row);
    };
    for (const t of txs) {
      if (!t.tx_date.startsWith(month)) continue;
      const v = setEffect(t, ids);
      if (isPay(t, v)) {
        count++;
        add(inn, t);
        continue;
      }
      if (t.kind === "transfer" || !v || !isFlow(t.category)) continue;
      count++;
      if (t.kind === "in") add(inn, t);
      else if (t.category === SAVING) saved += t.amount;
      else add(out, t);
    }
    const sorted = (m: Map<string, NoteLine>) => [...m.values()].sort((a, b) => b.amount - a.amount);
    const sum = (m: Map<string, NoteLine>) => [...m.values()].reduce((n, x) => n + x.amount, 0);
    return { month, count, saved, income: sum(inn), expense: sum(out), in: sorted(inn), out: sorted(out) };
  });
}

/** Bulan yang catatannya cukup lengkap untuk dirata-rata (bukan bulan berjalan). firstDate = catatan paling awal. */
export function fullMonths(list: NoteMonth[], thisMonth: string, firstDate: string | null): NoteMonth[] {
  return list.filter((m) => m.month < thisMonth && m.income > 0 && m.expense > 0 && m.count >= 5 && !!firstDate && firstDate <= `${m.month}-07`).slice(-AVG_MONTHS);
}

/** Bulan-bulan catatan menjadi isian Peta Income: rata-rata per sumber dan per jenis belanja. */
export function toSources(list: NoteMonth[], kinds: Record<string, IncomeKind>): { sources: Source[]; expenses: Expense[] } {
  const n = Math.max(1, list.length);
  const keys = (pick: "in" | "out") => {
    const m = new Map<string, { label: string; per: number[] }>();
    list.forEach((mo, i) => {
      for (const x of mo[pick]) {
        const row = m.get(x.key) ?? { label: x.label, per: Array(list.length).fill(0) as number[] };
        row.per[i] = x.amount;
        m.set(x.key, row);
      }
    });
    return m;
  };
  const inn = keys("in");
  const hasSalary = inn.has("gaji");
  const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / n);
  const sources: Source[] = [...inn.entries()].map(([key, x]) => {
    const row: Source = { kind: kindOf(key, kinds, hasSalary), name: x.label, amount: avg(x.per) };
    // Naik turun lebih dari 30%: hitungan mimpi memakai bulan terkecil, sama seperti taksiran penghasilan tidak tetap.
    const max = Math.max(...x.per);
    if (x.per.length > 1 && (max - Math.min(...x.per)) / max > 0.3) {
      row.irregular = true;
      row.months = [...x.per].reverse();
    }
    return row;
  });
  const expenses = [...keys("out").values()].map((x) => ({ name: x.label, amount: avg(x.per) }));
  return { sources: sources.sort((a, b) => b.amount - a.amount), expenses: expenses.sort((a, b) => b.amount - a.amount) };
}
