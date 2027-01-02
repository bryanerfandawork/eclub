"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { OrderTaskInput, TaskTarget } from "@/lib/order-task";

const UUID = /^[0-9a-f-]{36}$/;
const isDay = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "");
const id = (v?: string) => (v && UUID.test(v) ? v : "");
const say = (m: string) => (/does not exist|schema cache|Could not find/i.test(m) ? "Bagian ini aktif setelah SQL 144 dijalankan." : /belum terhubung ke bisnis/i.test(m) ? "Aktivitas ini tidak bisa dipilih. Aktivitasnya harus terhubung ke bisnis ini dan Anda harus jadi anggotanya." : m);

/** Kenapa pilihannya kosong: pemilik belum menghubungkan, kasir menunggu pemilik, atau kasir belum jadi anggota. */
export type NoTarget = "owner" | "unlinked" | "not_member";

/** Aktivitas yang terhubung ke bisnis ini dan diikuti orang yang masuk. Hak akses dicek di database (SQL 144, 185). */
export async function orderTaskOptions(order: string): Promise<{ list?: TaskTarget[]; why?: NoTarget; error?: string }> {
  if (isDemoMode || !UUID.test(order)) return { error: "Pesanan tidak ditemukan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_order_task_options", { p_order: order });
  if (error) return { error: say(error.message) };
  const list = (data ?? []) as TaskTarget[];
  if (list.length) return { list };
  const [{ data: o }, { data: auth }] = await Promise.all([supabase.from("shop_orders").select("shop_id, owner_id").eq("id", order).maybeSingle(), supabase.auth.getUser()]);
  if (!o || o.owner_id === auth.user?.id) return { list, why: "owner" };
  const { data: links } = await supabase.rpc("shop_link_names", { p_shop: o.shop_id });
  return { list, why: ((links ?? []) as { kind: string }[]).some((l) => l.kind === "activity") ? "not_member" : "unlinked" };
}

/** Pesanan jadi tugas baru, atau poin baru di tugas yang sudah ada. */
export async function addOrderTask(order: string, x: OrderTaskInput): Promise<{ task?: string; ws?: string; error?: string }> {
  if (isDemoMode || !UUID.test(order)) return { error: "Pesanan tidak ditemukan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_order_task_add", {
    p_order: order,
    p: {
      ref: String(x.ref ?? "").slice(0, 60),
      ws: id(x.ws),
      task: id(x.task),
      section: id(x.section),
      title: String(x.title ?? "").slice(0, 160),
      description: String(x.description ?? "").slice(0, 2000),
      assignee: id(x.assignee),
      helpers: (x.helpers ?? []).filter((h) => UUID.test(h)).slice(0, 20),
      plan: isDay(x.plan),
      due: isDay(x.due),
      important: !!x.important,
      acc: !!x.acc,
      items: (x.items ?? []).map((i) => String(i).trim().slice(0, 160)).filter(Boolean).slice(0, 200),
      template: id(x.template),
    },
  });
  if (error) return { error: say(error.message) };
  const r = data as { task: string; ws: string };
  revalidatePath(`/bisnis/pesanan/${order}`);
  revalidatePath("/bisnis/pesanan");
  revalidatePath(`/tim/${r.ws}`, "layout");
  revalidatePath("/today");
  return { task: r.task, ws: r.ws };
}

/** Ubah judul tugas dari pesanan, atau tambah poin ke dalamnya (SQL 159). */
export async function editOrderTask(order: string, task: string, x: { title: string; items: string[]; template?: string }): Promise<{ ok?: boolean; error?: string }> {
  if (isDemoMode || !UUID.test(order) || !UUID.test(task)) return { error: "Tugas tidak ditemukan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_order_task_edit", {
    p_order: order,
    p_task: task,
    p: { title: String(x.title ?? "").slice(0, 160), items: (x.items ?? []).map((i) => String(i).trim().slice(0, 160)).filter(Boolean).slice(0, 200), template: id(x.template) },
  });
  if (error) return { error: say(error.message).replace("144", "159") };
  revalidatePath(`/bisnis/pesanan/${order}`);
  revalidatePath("/bisnis/pesanan");
  revalidatePath(`/tim/${(data as { ws: string }).ws}`, "layout");
  revalidatePath("/today");
  return { ok: true };
}
