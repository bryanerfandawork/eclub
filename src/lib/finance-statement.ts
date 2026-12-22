import "server-only";
import { catInfo, type Tx } from "./finance";
import { getCustomCats, getPockets } from "./finance-server";
import { pocketName } from "./pockets";
import { txsSince, type Scope } from "./finance-report";

/** Rekening koran: mutasi per kantong dengan saldo berjalan. from (termasuk) … to (tidak termasuk), YYYY-MM-DD. */
export type StatementRow = { date: string; desc: string; detail: string; debit: number; credit: number; balance: number };
export type Statement = { pocket: string; opening: number; closing: number; totalIn: number; totalOut: number; rows: StatementRow[] };

const effectOn = (t: Tx, id: string) => {
  if (t.kind === "in") return t.pocket_id === id ? t.amount : 0;
  if (t.kind === "out") return t.pocket_id === id ? -t.amount : 0;
  return (t.to_pocket_id === id ? t.amount : 0) - (t.pocket_id === id ? t.amount : 0);
};

export async function buildStatements(scope: Scope, from: string, to: string, pocketId?: string): Promise<Statement[]> {
  const pockets = (await getPockets()).filter((p) => scope.ids.includes(p.id) && (!pocketId || p.id === pocketId));
  const name = new Map((await getPockets()).map((p) => [p.id, p.name]));
  const [since, userCats] = await Promise.all([txsSince(scope.ids, from), getCustomCats()]);
  return pockets.map((p) => {
    const mine = since.filter((t) => t.pocket_id === p.id || t.to_pocket_id === p.id);
    const after = mine.filter((t) => t.tx_date >= to).reduce((n, t) => n + effectOn(t, p.id), 0);
    const inRange = mine.filter((t) => t.tx_date < to);
    const closing = p.balance - after;
    const opening = closing - inRange.reduce((n, t) => n + effectOn(t, p.id), 0);
    let bal = opening, totalIn = 0, totalOut = 0;
    const rows: StatementRow[] = [];
    for (const t of inRange) {
      const v = effectOn(t, p.id);
      if (!v) continue;
      bal += v;
      if (v > 0) totalIn += v; else totalOut -= v;
      const c = catInfo(t, userCats);
      const other = t.kind === "transfer" ? (v > 0 ? name.get(t.pocket_id ?? "") ?? t.payer_label : name.get(t.to_pocket_id ?? "") ?? t.payer_label) : null;
      const base = t.note || c.label;
      rows.push({
        date: t.tx_date,
        desc: t.kind === "transfer" ? `${base} (${v > 0 ? "dari" : "ke"} ${other ?? "kantong lain"})` : base,
        detail: c.label,
        debit: v < 0 ? -v : 0,
        credit: v > 0 ? v : 0,
        balance: bal,
      });
    }
    return { pocket: pocketName(p), opening, closing, totalIn, totalOut, rows };
  });
}
