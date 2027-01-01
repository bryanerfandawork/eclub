"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMyShop } from "@/lib/shop-server";
import { getShopActivities } from "@/lib/shift-server";
import type { ShiftStats } from "@/lib/shift";

type Res = { ok?: boolean; error?: string };
const UUID = /^[0-9a-f-]{36}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const say = (m: string) => (/does not exist|schema cache|Could not find/i.test(m) ? "Shift aktif setelah SQL 135 dijalankan." : m);
const money = (n: unknown) => Math.max(0, Math.min(99_999_999_999, Math.round(Number(n) || 0)));

function refresh() {
  for (const p of ["/shift", "/today", "/bisnis", "/bisnis/kasir", "/bisnis/shift", "/bisnis/laporan"]) revalidatePath(p);
}

async function call(fn: string, args: Record<string, unknown>): Promise<{ data?: unknown; error?: string }> {
  if (isDemoMode) return { error: "Mode demo: belum bisa disimpan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { error: say(error.message) };
  refresh();
  return { data };
}

export async function startShift(shop: string, plan: string | null, opening: number | null): Promise<Res> {
  if (!UUID.test(shop)) return { error: "Bisnis tidak ditemukan." };
  const r = await call("shift_start", { p_shop: shop, p_plan: plan && UUID.test(plan) ? plan : null, p_opening: opening === null ? null : money(opening) });
  return r.error ? { error: r.error } : { ok: true };
}

/** Pemilik: satu tombol mulai. Aktivitas bisnis ini memakai jam kerja dari shift, tanpa Mulai kerjakan per tugas (SQL 137). */
export async function oneStart(): Promise<Res> {
  if (isDemoMode) return { error: "Mode demo: belum bisa disimpan." };
  const { shop, access } = await getMyShop();
  if (!shop || !access.owner) return { error: "Khusus pemilik bisnis." };
  const ids = (await getShopActivities(shop.id, shop.workspace_id)).filter((w) => w.work_mode === "task").map((w) => w.id);
  if (!ids.length) return { ok: true };
  const supabase = await createClient();
  const { data, error } = await supabase.from("workspaces").update({ work_mode: "shift" }).in("id", ids).select("id");
  if (error || !data?.length) return { error: "Belum tersimpan. Coba lagi." };
  refresh();
  for (const id of ids) revalidatePath(`/tim/${id}`);
  return { ok: true };
}

export async function endShift(id: string, counted: number | null, note: string, /** Jam selesai yang sebenarnya; kosong = sekarang. */ ended?: string | null): Promise<Res & { stats?: ShiftStats }> {
  if (!UUID.test(id)) return { error: "Shift tidak ditemukan." };
  const r = await call("shift_end", { p_shift: id, p_counted: counted === null ? null : money(counted), p_note: String(note ?? "").slice(0, 500), ...(ended && Number.isFinite(Date.parse(ended)) ? { p_ended: new Date(ended).toISOString() } : {}) });
  if (r.error) return { error: ended && /SQL 135/.test(r.error) ? "Pilihan jam lain belum aktif. Pilih Sekarang dulu." : r.error };
  revalidatePath(`/bisnis/shift/${id}`);
  return { ok: true, stats: r.data as ShiftStats };
}

export async function moveCash(id: string, kind: "in" | "out" | "drop", amount: number, note: string): Promise<Res> {
  if (!UUID.test(id)) return { error: "Shift tidak ditemukan." };
  const r = await call("shift_cash", { p_shift: id, p_kind: kind, p_amount: money(amount), p_note: String(note ?? "") });
  if (!r.error) revalidatePath("/keuangan");
  return r.error ? { error: r.error } : { ok: true };
}

export async function settleShift(id: string): Promise<Res> {
  if (!UUID.test(id)) return { error: "Shift tidak ditemukan." };
  const r = await call("shift_settle", { p_shift: id });
  revalidatePath(`/bisnis/shift/${id}`);
  revalidatePath("/keuangan");
  return r.error ? { error: r.error } : { ok: true };
}

export async function savePlan(input: { id?: string | null; name: string; start: string; end: string; days: number[]; note: string; people: { user: string; duty: string }[] }): Promise<Res> {
  const { shop, access } = await getMyShop();
  if (!shop || !access.owner) return { error: "Hanya pemilik bisnis yang bisa mengatur jadwal shift." };
  if (!TIME.test(input.start) || !TIME.test(input.end)) return { error: "Isi jam mulai dan jam selesai." };
  const r = await call("shop_shift_plan_save", {
    p_shop: shop.id,
    p: { id: input.id && UUID.test(input.id) ? input.id : null, name: input.name, start: input.start, end: input.end, days: input.days, note: input.note, people: (input.people ?? []).filter((x) => UUID.test(x.user)).slice(0, 100) },
  });
  revalidatePath("/bisnis/tim");
  return r.error ? { error: r.error } : { ok: true };
}

export async function removePlan(id: string): Promise<Res> {
  if (!UUID.test(id)) return { error: "Jadwal tidak ditemukan." };
  const r = await call("shop_shift_plan_off", { p_plan: id });
  return r.error ? { error: r.error } : { ok: true };
}

export async function setDay(plan: string, day: string, user: string, works: boolean | null): Promise<Res> {
  if (!UUID.test(plan) || !UUID.test(user) || !DAY.test(day)) return { error: "Data belum lengkap." };
  const r = await call("shop_shift_day_set", { p_plan: plan, p_day: day, p_user: user, p_works: works });
  return r.error ? { error: r.error } : { ok: true };
}
