import "server-only";
import { getMe } from "./me";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { dealSummary, type Deal, type DealCost, type DealDream, type DealPayment } from "./project-money";

/** Keuangan satu project. null = SQL 033 belum dijalankan (atau bukan pemilik). */
export async function getDeal(ws: string) {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const [d, c, p, m] = await Promise.all([
    supabase.from("ws_deals").select("*").eq("workspace_id", ws).maybeSingle(),
    supabase.from("ws_deal_costs").select("id, label, amount, category, tx_id, created_at").eq("workspace_id", ws).order("created_at"),
    supabase.from("ws_deal_payments").select("id, amount, paid_on, pocket_id, tx_id, note").eq("workspace_id", ws).order("paid_on"),
    supabase.from("ws_deal_dreams").select("dream_id, amount").eq("workspace_id", ws),
  ]);
  if (d.error) return null;
  const num = <T extends { amount: number }>(rows: T[] | null) => (rows ?? []).map((r) => ({ ...r, amount: Number(r.amount) }));
  const deal = d.data ? ({ ...d.data, value: Number(d.data.value) } as Deal) : null;
  const costs = num(c.data as DealCost[] | null);
  const payments = num(p.data as DealPayment[] | null);
  const dreams = num(m.data as DealDream[] | null);
  return { deal, costs, payments, dreams, sum: dealSummary(deal, costs, payments) };
}

/** Ringkasan bayar untuk beberapa project milik saya (daftar ruang kerja, pengingat). */
export async function getDealSummaries(ws: string[]) {
  const out: Record<string, ReturnType<typeof dealSummary> & { closed: boolean }> = {};
  if (isDemoMode || !ws.length) return out;
  const supabase = await createClient();
  const [d, c, p] = await Promise.all([
    supabase.from("ws_deals").select("workspace_id, value, closed_at").in("workspace_id", ws),
    supabase.from("ws_deal_costs").select("workspace_id, amount").in("workspace_id", ws),
    supabase.from("ws_deal_payments").select("workspace_id, amount").in("workspace_id", ws),
  ]);
  if (d.error) return out;
  for (const row of (d.data ?? []) as { workspace_id: string; value: number; closed_at: string | null }[]) {
    const id = row.workspace_id;
    const costs = ((c.data ?? []) as { workspace_id: string; amount: number }[]).filter((x) => x.workspace_id === id);
    const pays = ((p.data ?? []) as { workspace_id: string; amount: number }[]).filter((x) => x.workspace_id === id);
    out[id] = { ...dealSummary({ value: Number(row.value) }, costs, pays), closed: !!row.closed_at };
  }
  return out;
}

export type MyProject = { id: string; name: string; end_date: string | null; archived: boolean; client: string | null; pay_due: string | null; work_done: boolean } & ReturnType<typeof dealSummary> & { closed: boolean };

/** Semua project milik saya + status bayarnya (halaman Keuangan › Project, kekayaan bersih, pengingat). */
async function getMyProjectsRaw(): Promise<MyProject[] | null> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { user } = await getMe();
  if (!user) return [];
  const [{ data: ws }, d, c, p] = await Promise.all([
    supabase.from("workspaces").select("id, name, end_date, archived").eq("owner_id", user.id).eq("kind", "project").order("created_at", { ascending: false }),
    supabase.from("ws_deals").select("workspace_id, value, client_name, pay_due, work_done_at, closed_at"),
    supabase.from("ws_deal_costs").select("workspace_id, amount"),
    supabase.from("ws_deal_payments").select("workspace_id, amount"),
  ]);
  if (d.error) return null;
  const deals = (d.data ?? []) as { workspace_id: string; value: number; client_name: string | null; pay_due: string | null; work_done_at: string | null; closed_at: string | null }[];
  return ((ws ?? []) as { id: string; name: string; end_date: string | null; archived: boolean }[]).map((w) => {
    const deal = deals.find((x) => x.workspace_id === w.id);
    const costs = ((c.data ?? []) as { workspace_id: string; amount: number }[]).filter((x) => x.workspace_id === w.id);
    const pays = ((p.data ?? []) as { workspace_id: string; amount: number }[]).filter((x) => x.workspace_id === w.id);
    return {
      ...w,
      client: deal?.client_name ?? null,
      pay_due: deal?.pay_due ?? null,
      work_done: !!deal?.work_done_at,
      closed: !!deal?.closed_at,
      ...dealSummary(deal ? { value: Number(deal.value) } : null, costs, pays),
    };
  });
}
export const getMyProjects = cache(getMyProjectsRaw);

/** Uang project yang belum dibayar klien (piutang project). */
export const getProjectDue = cache(async () => {
  const list = (await getMyProjects()) ?? [];
  const open = list.filter((x) => !x.closed && (x.status === "unpaid" || x.status === "partial"));
  return { count: open.length, left: open.reduce((n, x) => n + x.left, 0), list: open };
});
