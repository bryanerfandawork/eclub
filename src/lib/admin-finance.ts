// Perhitungan dashboard Admin > Keuangan (SQL 062). Dipakai halaman admin saja.

/** Harga Claude per 1 juta token (USD): [masuk, keluar]. Haiku 5.5 0,10/0,50 · Sonnet 5.5 2/10. */
export function aiPrice(model: string | null): [number, number] {
  return model?.includes("sonnet") ? [2, 10] : [0.1, 0.5];
}

export type AiRow = { model: string | null; tokens_in: number; tokens_out: number; uses?: number };
export const aiCostUsd = (rows: AiRow[]) =>
  rows.reduce((n, r) => n + (Number(r.tokens_in) * aiPrice(r.model)[0] + Number(r.tokens_out) * aiPrice(r.model)[1]) / 1_000_000, 0);

export type Cost = { id: string; name: string; amount: number; per: "month" | "year" | "percent"; active: boolean; note: string | null };

export type FinMonth = {
  m: string;
  new_users: number;
  new_payers: number;
  orders: number;
  rev_plus: number;
  rev_pro: number;
  rev_credit: number;
  rev_other: number;
  discount: number;
  coupon_orders: number;
  commission: number;
  payouts: number;
  ai: AiRow[];
};

export type FinData = {
  members: {
    total: number;
    new_this_month: number;
    ever_paid: number;
    trial: number;
    plus_monthly: number;
    plus_yearly: number;
    plus_granted: number;
    pro_monthly: number;
    pro_yearly: number;
    pro_granted: number;
  };
  mrr: number;
  commission_owed: number;
  months: FinMonth[];
};

export type MonthCalc = FinMonth & { revenue: number; aiCost: number; fixed: number; percentCost: number; costs: number; net: number };

/** Biaya tetap per bulan (tahunan dibagi 12) dan total persen dari pemasukan. */
export function costRates(costs: Cost[]) {
  const on = costs.filter((c) => c.active);
  const fixed = on.reduce((n, c) => n + (c.per === "month" ? Number(c.amount) : c.per === "year" ? Number(c.amount) / 12 : 0), 0);
  const percent = on.reduce((n, c) => n + (c.per === "percent" ? Number(c.amount) : 0), 0);
  return { fixed, percent };
}

export function calcMonths(months: FinMonth[], costs: Cost[], usdRate: number): MonthCalc[] {
  const { fixed, percent } = costRates(costs);
  return months.map((m) => {
    const revenue = Number(m.rev_plus) + Number(m.rev_pro) + Number(m.rev_credit) + Number(m.rev_other);
    const aiCost = Math.round(aiCostUsd(m.ai ?? []) * usdRate);
    const percentCost = Math.round((revenue * percent) / 100);
    const costsTotal = Math.round(fixed) + percentCost + aiCost + Number(m.commission);
    return { ...m, revenue, aiCost, fixed: Math.round(fixed), percentCost, costs: costsTotal, net: revenue - costsTotal };
  });
}

export const idr = (n: number) => (n < 0 ? "-Rp" : "Rp") + Math.abs(Math.round(n)).toLocaleString("id-ID");
export const monthLabel = (ym: string, long = false) =>
  new Date(ym + "-15T00:00:00Z").toLocaleDateString("id-ID", { month: long ? "long" : "short", year: long ? "numeric" : "2-digit", timeZone: "UTC" });
