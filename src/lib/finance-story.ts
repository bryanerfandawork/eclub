import { catInfo, isFlow, isPass, isPay, setEffect, type CustomCat, type Tx } from "./finance";

/**
 * Perjalanan uang satu periode (Ridha, 30 Des 2026): uang di awal + masuk - keluar ± hanya lewat = uang di akhir.
 * Dipakai layar Keuangan DAN laporan supaya angkanya selalu sama. Setiap catatan masuk ke tepat satu baris,
 * jadi jumlahnya pasti cocok dengan saldo.
 */
export type StoryLine = { key: string; label: string; amount: number; count: number };
export type StoryPart = { total: number; lines: StoryLine[] };
export type Story = {
  opening: number;
  /** Saldo awal yang dicatat di periode ini (sudah termasuk di opening). */
  initial: number;
  income: StoryPart;
  /** Angka positif = uang keluar. */
  expense: StoryPart;
  /** Bukan penghasilan dan bukan belanja: uang lewat, pindah, talangan, modal, utang, penyesuaian. */
  other: StoryPart;
  /** Pindah antar kantong di dalam kumpulan ini: jumlah uang tidak berubah. */
  moves: { total: number; count: number };
  closing: number;
};

/** Nama baris laporan. "Lainnya" dibedakan supaya tidak muncul dua baris yang namanya sama. */
export function lineLabel(t: Tx, v: number, cats?: CustomCat[]): string {
  if (isPay(t, v)) return "🧑‍💼 Gaji dari usaha";
  if (isPass(t.category)) return v > 0 ? "📨 Uang lewat diterima" : "📨 Uang lewat diteruskan";
  if (t.category === "pindah") return v > 0 ? "🔁 Pindah dana masuk" : "🔁 Pindah dana keluar";
  const c = catInfo(t, cats);
  if (t.kind !== "transfer" && c.label === "Lainnya") return v > 0 ? "➕ Pemasukan lain" : "📦 Pengeluaran lain";
  return `${c.emoji} ${c.label}`;
}

export function buildStory(txs: Tx[], ids: Iterable<string>, closing: number, cats?: CustomCat[]): Story {
  const set = new Set(ids);
  const maps = { income: new Map<string, StoryLine>(), expense: new Map<string, StoryLine>(), other: new Map<string, StoryLine>() };
  const moves = { total: 0, count: 0 };
  let initial = 0;
  for (const t of txs) {
    const v = setEffect(t, set);
    if (!v) {
      if (t.kind === "transfer" && t.to_pocket_id && set.has(t.to_pocket_id)) {
        moves.total += t.amount;
        moves.count++;
      }
      continue;
    }
    if (t.category === "saldo_awal") {
      initial += v;
      continue;
    }
    const flow = (t.kind !== "transfer" && isFlow(t.category)) || isPay(t, v);
    const m = !flow ? maps.other : v > 0 ? maps.income : maps.expense;
    const label = lineLabel(t, v, cats);
    const row = m.get(label) ?? { key: label, label, amount: 0, count: 0 };
    row.amount += flow ? Math.abs(v) : v;
    row.count++;
    m.set(label, row);
  }
  const part = (m: Map<string, StoryLine>): StoryPart => {
    const lines = [...m.values()].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
    return { total: lines.reduce((n, l) => n + l.amount, 0), lines };
  };
  const income = part(maps.income), expense = part(maps.expense), other = part(maps.other);
  return { opening: closing - income.total + expense.total - other.total, initial, income, expense, other, moves, closing };
}
