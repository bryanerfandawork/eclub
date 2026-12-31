import "server-only";
import { cache } from "react";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";
import { todayJakarta } from "@/lib/format";
import { isEntrusted, isFlow, isPay, setEffect } from "@/lib/finance";
import { getBooks, getPockets, pocketTxs } from "@/lib/finance-server";
import { getOwnBiz } from "@/lib/own-biz";
import { personalIds } from "@/lib/income-notes-server";
import { pageAll } from "@/lib/page-all";

/** sell = jual N produk per hari · money = uang masuk per bulan (SQL 162, gabungan Rencana Income & Target Jualan). */
export type DailyTarget = {
  id: string;
  kind: "sell" | "money";
  dream_id: string | null;
  dream_title: string | null;
  /** Nama produk, atau nama target uang. */
  product: string;
  product_id: string | null;
  units: number;
  price: number;
  per_day: number;
  /** Target uang per bulan. */
  amount: number;
  /** personal | cat:<kategori> | book:<id> */
  source: string | null;
  workspace_id: string | null;
  repeat_id: string | null;
};

/** got = sudah tercapai (hari ini untuk sell, bulan ini untuk money) dalam satuan `unit`. */
export type TargetNow = { t: DailyTarget; got: number; goal: number; pct: number; done: boolean; unit: "pcs" | "rp"; /** money: per hari yang masih perlu sampai akhir bulan. */ perDayLeft: number; daysLeft: number; /** Usaha yang hanya dikelola: hasilnya bukan uang saya, jangan disarankan. */ managed: boolean };

const OLD = "dream_id, dream_title, product, units, price, per_day, workspace_id, repeat_id";
const COLS = `id, kind, product_id, amount, source, ${OLD}`;

/** Semua target aktif. ready = SQL 162 sudah dijalankan (sebelum itu: satu target jualan saja). */
export const getTargets = cache(async (): Promise<{ list: DailyTarget[]; ready: boolean }> => {
  if (isDemoMode) return { list: [], ready: false };
  const me = await getMe();
  if (!me.user) return { list: [], ready: false };
  const supabase = await createClient();
  const r = await supabase.from("daily_targets").select(COLS).order("created_at");
  if (!r.error) return { list: (r.data ?? []).map((t) => ({ ...t, amount: Number(t.amount), price: Number(t.price), per_day: Number(t.per_day) })) as DailyTarget[], ready: true };
  const o = await supabase.from("daily_targets").select(OLD).maybeSingle();
  if (o.error || !o.data) return { list: [], ready: false };
  return { list: [{ ...(o.data as Omit<DailyTarget, "id" | "kind" | "product_id" | "amount" | "source">), id: "lama", kind: "sell", product_id: null, amount: 0, source: null }], ready: false };
});

type Item = { id?: string; qty?: number; price?: number };

/** Produk Bisnisku yang terjual hari ini (Kasir & pesanan selesai). Varian dihitung ke produk induknya. */
async function soldToday(ids: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const supabase = await createClient();
  const [kids, orders] = await Promise.all([
    supabase.from("shop_products").select("id, parent_id").in("parent_id", ids).limit(1000),
    pageAll<{ items: Item[] | null }>((a, b) => supabase.from("shop_orders").select("id, items").eq("status", "done").gte("done_at", `${todayJakarta()}T00:00:00+07:00`).order("id").range(a, b)),
  ]);
  const root = new Map(ids.map((id) => [id, id]));
  for (const k of (kids.error ? [] : (kids.data ?? [])) as { id: string; parent_id: string }[]) root.set(k.id, k.parent_id);
  for (const o of orders.rows)
    for (const i of o.items ?? []) {
      const id = root.get(i.id ?? "");
      if (id) out.set(id, (out.get(id) ?? 0) + (Number(i.qty) || 0));
    }
  return out;
}

const monthStart = (back = 0) => {
  const d = new Date(`${todayJakarta().slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - back);
  return d.toISOString().slice(0, 10);
};

/** Uang masuk yang cocok dengan sumber target, sejak `from` sampai sebelum `to`. */
async function moneyIn(sources: string[], from: string, to?: string): Promise<Map<string, number>> {
  const out = new Map(sources.map((s) => [s, 0]));
  const books = sources.filter((s) => s.startsWith("book:"));
  const personal = sources.filter((s) => !s.startsWith("book:"));
  const jobs: Promise<void>[] = [];
  if (personal.length)
    jobs.push(
      (async () => {
        const ids = await personalIds();
        const set = new Set(ids);
        for (const t of await pocketTxs(ids, from, to)) {
          const v = setEffect(t, set);
          if (!(isPay(t, v) || (t.kind === "in" && v > 0 && isFlow(t.category)))) continue;
          for (const s of personal) if (s === "personal" || s === `cat:${t.category}`) out.set(s, (out.get(s) ?? 0) + t.amount);
        }
      })(),
    );
  for (const s of books)
    jobs.push(
      (async () => {
        const ids = (await getPockets()).filter((p) => p.book_id === s.slice(5)).map((p) => p.id);
        const set = new Set(ids);
        const sum = (await pocketTxs(ids, from, to)).filter((t) => t.kind === "in" && isFlow(t.category) && setEffect(t, set) > 0).reduce((n, t) => n + t.amount, 0);
        out.set(s, sum);
      })(),
    );
  await Promise.all(jobs);
  return out;
}

/** Omzet usaha milik sendiri hari ini, untuk target jualan yang produknya diketik (tanpa Bisnisku). */
async function omzetToday(): Promise<number> {
  const supabase = await createClient();
  const [books, tx] = await Promise.all([
    getBooks(),
    pageAll<{ amount: number; category: string; book_id: string | null }>((a, b) => supabase.from("fin_transactions").select("id, amount, category, book_id").eq("wallet", "business").eq("kind", "in").eq("tx_date", todayJakarta()).order("id").range(a, b)),
  ]);
  const mine = new Set(books.filter((b) => b.mine && !isEntrusted(b)).map((b) => b.id));
  return tx.rows.filter((r) => isFlow(r.category) && (!r.book_id || mine.has(r.book_id))).reduce((n, r) => n + Number(r.amount), 0);
}

/** Target yang memakai usaha kelolaan: produknya milik usaha itu, atau buku usahanya. */
async function managedTargets(list: DailyTarget[], pids: string[]): Promise<Set<string>> {
  if (!pids.length && !list.some((t) => t.source?.startsWith("book:"))) return new Set();
  const { managed, managedBooks } = await getOwnBiz();
  const ids = managed.map((m) => m.id);
  const { data } = pids.length && ids.length ? await (await createClient()).from("shop_products").select("id").in("id", pids).in("shop_id", ids) : { data: [] };
  const held = new Set(((data ?? []) as { id: string }[]).map((r) => r.id));
  return new Set(list.filter((t) => (t.kind === "sell" ? !!t.product_id && held.has(t.product_id) : !!t.source?.startsWith("book:") && managedBooks.has(t.source.slice(5)))).map((t) => t.id));
}

/** Progres semua target: terisi dari Kasir dan catatan Keuangan. */
export const getTargetsNow = cache(async (): Promise<TargetNow[]> => {
  const { list } = await getTargets();
  if (!list.length) return [];
  const pids = list.flatMap((t) => (t.kind === "sell" && t.product_id ? [t.product_id] : []));
  const sources = [...new Set(list.flatMap((t) => (t.kind === "money" && t.source ? [t.source] : [])))];
  const [sold, money, omzet, held] = await Promise.all([
    pids.length ? soldToday(pids) : null,
    sources.length ? moneyIn(sources, monthStart()) : null,
    list.some((t) => t.kind === "sell" && !t.product_id) ? omzetToday() : 0,
    managedTargets(list, pids),
  ]);
  const today = todayJakarta();
  const last = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).getUTCDate();
  const daysLeft = last - Number(today.slice(8, 10)) + 1;
  return list.map((t) => {
    const unit = t.kind === "sell" && (t.product_id || !t.price) ? "pcs" : "rp";
    const goal = t.kind === "money" ? t.amount : unit === "pcs" ? t.units : t.units * t.price;
    const got = t.kind === "money" ? (money?.get(t.source ?? "") ?? 0) : t.product_id ? (sold?.get(t.product_id) ?? 0) : t.price ? omzet : 0;
    return { t, got, goal, unit, daysLeft, managed: held.has(t.id), pct: goal > 0 ? Math.min(100, Math.floor((got / goal) * 100)) : 0, done: goal > 0 && got >= goal, perDayLeft: t.kind === "money" ? Math.ceil(Math.max(0, goal - got) / daysLeft) : 0 };
  });
});

/** Target uang: hasil bulan lalu sebagai pembanding (Plus). */
export async function getLastMonthMoney(list: DailyTarget[]): Promise<Map<string, number>> {
  const sources = [...new Set(list.flatMap((t) => (t.kind === "money" && t.source ? [t.source] : [])))];
  return sources.length ? moneyIn(sources, monthStart(1), monthStart()) : new Map();
}

/** Aktivitas yang bisa jadi tempat tugas target (milik sendiri, berjalan). */
export async function getTargetPlaces(): Promise<{ id: string; name: string; solo: boolean }[]> {
  if (isDemoMode) return [];
  const me = await getMe();
  if (!me.user) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("workspaces").select("id, name, solo").eq("owner_id", me.user.id).eq("archived", false).order("created_at", { ascending: false }).limit(30);
  return (data ?? []) as { id: string; name: string; solo: boolean }[];
}
