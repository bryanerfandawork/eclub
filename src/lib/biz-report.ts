import "server-only";
import { isDemoMode } from "./supabase/config";
import { todayJakarta } from "./format";
import { catInfo } from "./finance";
import { pl } from "./finance-report";
import { getPockets, pocketTxs } from "./finance-server";
import { getCustomers, getDoneOrders, getMyShop } from "./shop-server";
import { lowStock } from "./shop";
import { variantLabel } from "./variants";
import { getShopLinks } from "./biz-connect-server";
import { getPayReport, getShifts } from "./shift-server";

export type Period = { key: string; label: string; from: string; to: string; prevFrom: string; prevTo: string };

const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const monthEnd = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export function periodOf(p?: string): Period {
  const today = todayJakarta();
  if (p === "7" || p === "30" || p === "90") {
    const n = Number(p);
    const from = shift(today, -(n - 1));
    return { key: p, label: `${n} hari terakhir`, from, to: today, prevFrom: shift(from, -n), prevTo: shift(from, -1) };
  }
  const ym = p && /^\d{4}-\d{2}$/.test(p) ? p : today.slice(0, 7);
  const from = `${ym}-01`;
  const to = ym === today.slice(0, 7) ? today : monthEnd(ym);
  const prevYm = shift(from, -1).slice(0, 7);
  const [y, m] = ym.split("-").map(Number);
  return { key: ym, label: `${BULAN[m - 1]} ${y}`, from, to, prevFrom: `${prevYm}-01`, prevTo: ym === today.slice(0, 7) ? shift(`${prevYm}-01`, Number(today.slice(8)) - 1) : monthEnd(prevYm) };
}

export type BizReport = Awaited<ReturnType<typeof bizReport>>;

/** Laporan usaha: penjualan (kasir + online), modal terjual, laba kotor, biaya dari buku usaha, produk, pelanggan, stok. */
export async function bizReport(period: Period) {
  const [{ shop, products, catalog }, orders, prevOrders, customers, pockets] = await Promise.all([
    getMyShop(),
    getDoneOrders(period.from, period.to),
    getDoneOrders(period.prevFrom, period.prevTo),
    getCustomers(2000),
    getPockets(),
  ]);
  const costNow = new Map(products.map((p) => [p.id, Number(p.cost ?? 0)]));
  const orderCost = (o: (typeof orders)[number]) =>
    o.stock_done ? Number(o.cost_total ?? 0) : o.items.reduce((n, i) => n + (Number(i.cost ?? costNow.get(i.id) ?? 0) || 0) * i.qty, 0);
  const sum = (os: typeof orders) => {
    const revenue = os.reduce((n, o) => n + o.total, 0);
    const cost = os.reduce((n, o) => n + orderCost(o), 0);
    return { revenue, cost, gross: revenue - cost, count: os.length };
  };
  const now = sum(orders);
  const prev = sum(prevOrders);
  const discount = orders.reduce((n, o) => n + o.discount, 0);
  const memberOrders = orders.filter((o) => o.buyer_member_no);
  const byChannel = { pos: sum(orders.filter((o) => o.channel === "pos")), online: sum(orders.filter((o) => o.channel !== "pos")) };

  // Produk
  // Varian dijumlah ke produk induknya, rinciannya per varian (SQL 138).
  const parentOf = new Map(catalog.flatMap((p) => (p.variants ?? []).map((v) => [v.id, { id: p.id, name: p.name, label: variantLabel(v.variant_values ?? []) }] as const)));
  const prod = new Map<string, { name: string; qty: number; revenue: number; cost: number; variants: Map<string, number> }>();
  for (const o of orders) {
    const ratio = o.subtotal > 0 ? o.total / o.subtotal : 1;
    for (const i of o.items) {
      const par = parentOf.get(i.id);
      const k = par?.id ?? (i.id && i.id !== "manual" ? i.id : `m:${i.name}`);
      const r = prod.get(k) ?? { name: par?.name ?? i.name, qty: 0, revenue: 0, cost: 0, variants: new Map<string, number>() };
      if (par) r.variants.set(par.label, (r.variants.get(par.label) ?? 0) + i.qty);
      r.qty += i.qty;
      r.revenue += i.price * i.qty * ratio;
      r.cost += (Number(i.cost ?? costNow.get(i.id) ?? 0) || 0) * i.qty;
      prod.set(k, r);
    }
  }
  const topProducts = [...prod.values()].map((r) => ({ ...r, variants: [...r.variants.entries()].sort((a, b) => b[1] - a[1]), profit: r.revenue - r.cost, margin: r.revenue > 0 ? (r.revenue - r.cost) / r.revenue : 0 })).sort((a, b) => b.revenue - a.revenue);

  // Per hari
  const days: { date: string; revenue: number; count: number }[] = [];
  for (let d = period.from; d <= period.to; d = shift(d, 1)) days.push({ date: d, revenue: 0, count: 0 });
  for (const o of orders) {
    const d = new Date(o.done_at ?? o.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    const x = days.find((y) => y.date === d);
    if (x) {
      x.revenue += o.total;
      x.count += 1;
    }
  }
  const hours = Array.from({ length: 24 }, () => 0);
  for (const o of orders) hours[Number(new Date(o.done_at ?? o.created_at).toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" })) % 24] += 1;
  const busyHour = orders.length ? hours.indexOf(Math.max(...hours)) : null;

  // Pelanggan
  const custSpend = new Map<string, number>();
  for (const o of orders) if (o.customer_id) custSpend.set(o.customer_id, (custSpend.get(o.customer_id) ?? 0) + o.total);
  const cs = customers ?? [];
  const topCustomers = [...custSpend.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, v]) => ({ name: cs.find((c) => c.id === id)?.name ?? "Pelanggan", total: v }));
  const newCustomers = cs.filter((c) => c.created_at >= `${period.from}T00:00:00+07:00` && c.created_at <= `${period.to}T23:59:59+07:00`).length;
  const repeat = cs.filter((c) => c.visits >= 2).length;

  // Kantong tujuan
  const byPocket = new Map<string, number>();
  for (const o of orders) {
    const name = o.pocket_id ? pockets.find((p) => p.id === o.pocket_id)?.name ?? "Kantong lain" : "Tidak dicatat";
    byPocket.set(name, (byPocket.get(name) ?? 0) + o.total);
  }

  // Biaya dari buku usaha yang tersambung: buku kantong utama toko + semua buku yang dihubungkan (SQL 107).
  let book: { id: string; opex: [string, number][]; op: number; cogsCash: number; revCash: number; count: number } | null = null;
  const main = shop?.pocket_id ? pockets.find((p) => p.id === shop.pocket_id) : null;
  const links = shop ? ((await getShopLinks(shop.id)) ?? []) : [];
  const bookIds = new Set([...(main?.book_id ? [main.book_id] : []), ...links.filter((l) => l.kind === "book").map((l) => l.ref_id)]);
  if (bookIds.size && !isDemoMode) {
    const ids = pockets.filter((p) => p.book_id && bookIds.has(p.book_id)).map((p) => p.id);
    const next = new Date(Date.parse(`${period.to}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    const txs = await pocketTxs(ids, period.from, next);
    const r = pl(txs, new Set(ids));
    book = { id: main?.book_id ?? [...bookIds][0], count: bookIds.size, opex: r.opex.map(([k, v]) => [catInfo({ wallet: "business", kind: "out", category: k }).label, v]), op: r.op, cogsCash: r.cogs, revCash: r.rev };
  }

  // Shift & cara bayar (SQL 135). Kosong bila SQL belum dijalankan.
  const [pays, shifts] = shop ? await Promise.all([getPayReport(shop.id, period.from, period.to), getShifts({ shopId: shop.id, from: period.from, to: period.to, limit: 500 })]) : [null, []];
  const ended = shifts.filter((s) => s.ended_at);
  const byShift = new Map<string, { name: string; count: number; sales: number; orders: number; late: number }>();
  for (const s of ended) {
    const x = byShift.get(s.plan_name) ?? { name: s.plan_name, count: 0, sales: 0, orders: 0, late: 0 };
    x.count++;
    x.sales += s.summary?.sales ?? 0;
    x.orders += s.summary?.orders ?? 0;
    if (s.late_min >= 10) x.late++;
    byShift.set(s.plan_name, x);
  }
  const diffs = ended.filter((s) => s.counted_cash != null).map((s) => ({ name: s.user_name, diff: (s.counted_cash ?? 0) - (s.expected_cash ?? 0) }));
  const byHour = hours.map((n, h) => ({ h, n })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);

  // Paket tidak punya stok sendiri; nilainya sudah terhitung di isinya.
  const tracked = products.filter((p) => p.track_stock && !p.bundle?.length);
  return {
    shop,
    period,
    now,
    prev,
    growth: prev.revenue > 0 ? (now.revenue - prev.revenue) / prev.revenue : null,
    avg: now.count ? now.revenue / now.count : 0,
    margin: now.revenue > 0 ? now.gross / now.revenue : 0,
    discount,
    memberOrders: memberOrders.length,
    memberRevenue: memberOrders.reduce((n, o) => n + o.total, 0),
    byChannel,
    topProducts,
    days,
    busyHour,
    topCustomers,
    newCustomers,
    repeat,
    customers: cs.length,
    byPocket: [...byPocket.entries()].sort((a, b) => b[1] - a[1]),
    book,
    net: book ? now.gross - book.op : null,
    stockValue: tracked.reduce((n, p) => n + Math.max(0, Number(p.stock ?? 0)) * Number(p.cost ?? 0), 0),
    payMethods: pays?.methods ?? [],
    cashiers: pays?.staff ?? [],
    shifts: [...byShift.values()].sort((a, b) => b.sales - a.sales),
    cashDiff: { checked: diffs.length, off: diffs.filter((d) => d.diff !== 0), total: diffs.reduce((n, d) => n + d.diff, 0) },
    byHour,
    lowStock: tracked.filter(lowStock).map((p) => ({ name: p.name, stock: Number(p.stock ?? 0) })),
    noCost: products.filter((p) => p.available && !Number(p.cost ?? 0)).length,
    products: products.length,
  };
}

/** Ringkasan teks untuk AI (tanpa data pribadi pelanggan). */
export function reportForAi(r: BizReport) {
  const rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;
  const pc = (x: number) => `${Math.round(x * 100)}%`;
  // Nama kasir disamarkan jadi "Kasir A, B, …" supaya data pribadi tim tidak dikirim ke AI.
  const alias = new Map<string, string>();
  const who = (n: string) => alias.get(n) ?? (alias.set(n, `Kasir ${String.fromCharCode(65 + (alias.size % 26))}`), alias.get(n)!);
  const offBy = new Map<string, { n: number; sum: number }>();
  for (const d of r.cashDiff.off) offBy.set(who(d.name), { n: (offBy.get(who(d.name))?.n ?? 0) + 1, sum: (offBy.get(who(d.name))?.sum ?? 0) + d.diff });
  return [
    `Usaha: ${r.shop?.name ?? "-"} (kategori ${r.shop?.category ?? "-"}). Periode: ${r.period.label} (${r.period.from} s/d ${r.period.to}).`,
    `Omzet ${rp(r.now.revenue)} dari ${r.now.count} transaksi (periode sebelumnya ${rp(r.prev.revenue)}, ${r.prev.count} transaksi${r.growth != null ? `, perubahan ${pc(r.growth)}` : ""}).`,
    `Modal barang terjual ${rp(r.now.cost)}, laba kotor ${rp(r.now.gross)} (margin ${pc(r.margin)}). Rata-rata per transaksi ${rp(r.avg)}.`,
    r.book ? `Biaya operasional dari buku usaha: ${rp(r.book.op)} (${r.book.opex.slice(0, 6).map(([k, v]) => `${k} ${rp(v)}`).join(", ") || "-"}). Perkiraan laba bersih ${rp(r.net ?? 0)}.` : "Biaya operasional belum tersambung (kantong utama toko belum dipilih).",
    `Kasir ${rp(r.byChannel.pos.revenue)} (${r.byChannel.pos.count} trx), online ${rp(r.byChannel.online.revenue)} (${r.byChannel.online.count} trx).`,
    `Diskon diberikan ${rp(r.discount)}. Transaksi member EClub: ${r.memberOrders} (${rp(r.memberRevenue)}).`,
    `Produk teratas: ${r.topProducts.slice(0, 8).map((p) => `${p.name} terjual ${Math.round(p.qty)}${p.variants.length ? ` (${p.variants.slice(0, 5).map(([k, n]) => `${k} ${Math.round(n)}`).join(", ")})` : ""} omzet ${rp(p.revenue)} margin ${pc(p.margin)}`).join("; ") || "-"}.`,
    `Produk margin terendah: ${[...r.topProducts].filter((p) => p.revenue > 0).sort((a, b) => a.margin - b.margin).slice(0, 3).map((p) => `${p.name} ${pc(p.margin)}`).join("; ") || "-"}.`,
    `Pelanggan tercatat ${r.customers}, baru periode ini ${r.newCustomers}, belanja 2x+ ${r.repeat}. Jam paling ramai: ${r.busyHour != null ? `${r.busyHour}.00` : "-"}.`,
    `Nilai stok ${rp(r.stockValue)}. Stok menipis: ${r.lowStock.map((p) => p.name).join(", ") || "tidak ada"}. Produk belum diisi modal: ${r.noCost} dari ${r.products}.`,
    ...(r.byHour.length ? [`Transaksi per jam (WIB), teramai dulu: ${r.byHour.slice(0, 8).map((x) => `${x.h}.00 = ${x.n}`).join(", ")}.`] : []),
    ...(r.payMethods.length ? [`Cara bayar: ${r.payMethods.map(([k, v]) => `${k} ${rp(v)}`).join(", ")}.`] : []),
    ...(r.cashiers.length > 1 ? [`Penjualan per kasir: ${r.cashiers.map((c) => `${who(c.name)} ${c.count} trx ${rp(c.total)}`).join("; ")}.`] : []),
    ...(r.shifts.length ? [`Shift: ${r.shifts.map((s) => `${s.name} ${s.count}x, omzet ${rp(s.sales)}, ${s.orders} trx, terlambat ${s.late}x`).join("; ")}.`, `Uang laci: ${r.cashDiff.checked} shift dihitung, ${r.cashDiff.off.length} tidak pas (total selisih ${rp(r.cashDiff.total)})${offBy.size ? `: ${[...offBy].map(([k, v]) => `${k} ${v.n}x ${rp(v.sum)}`).join(", ")}` : ""}.`] : []),
  ].join("\n");
}
