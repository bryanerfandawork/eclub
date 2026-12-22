import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getAccount, getLimit, isAdmin } from "./plans";
import { todayJakarta } from "./format";
import { addDays, lockedIds, type Reminder, type ReminderLog } from "./reminder";

/** Hak paket: berapa pengingat aktif, dan apakah fitur lengkap (Plus ke atas) terbuka. */
export const getReminderAccess = cache(async () => {
  if (isDemoMode) return { max: null as number | null, smart: true, pro: false };
  const [max, smart, acc] = await Promise.all([getLimit("reminder"), getLimit("reminder_smart"), getAccount()]);
  return { max, smart: smart === null || smart > 0, pro: acc.tier === "pro" || isAdmin(acc.role) };
});

const demo = (): Reminder[] => {
  const t = todayJakarta();
  const row = (id: string, emoji: string, title: string, category: string, amount: number | null, every: Reminder["every"], inDays: number): Reminder => ({
    id, emoji, title, category, amount, every, every_n: 1, flow: "out", anchor_date: addDays(t, inDays), due_date: addDays(t, inDays), offsets: [7, 3, 1, 0], remind_hour: 7,
    snooze_until: null, status: "active", pocket_id: null, fin_category: null, is_business: false, note: null, created_at: t,
  });
  return [row("demo1", "🌐", "Internet rumah", "Internet & pulsa", 350_000, "month", 2), row("demo2", "🛵", "Pajak motor", "Pajak", 275_000, "year", 24), row("demo3", "🔗", "Domain toko", "Usaha", 180_000, "year", 80)];
};

/** Semua pengingat saya. ready = false bila SQL 118 belum dijalankan. */
export const getReminders = cache(async (): Promise<{ ready: boolean; list: Reminder[]; locked: Set<string> }> => {
  if (isDemoMode) return { ready: true, list: demo(), locked: new Set() };
  const supabase = await createClient();
  const [{ data, error }, access] = await Promise.all([supabase.from("reminders").select("*").order("due_date").limit(500), getReminderAccess()]);
  if (error) return { ready: false, list: [], locked: new Set() };
  const list = ((data ?? []) as Reminder[]).map((r) => ({ ...r, amount: r.amount == null ? null : Number(r.amount) }));
  return { ready: true, list, locked: lockedIds(list, access.max) };
});

export async function getReminderLogs(id: string): Promise<ReminderLog[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("reminder_logs").select("*").eq("reminder_id", id).order("created_at", { ascending: false }).limit(24);
  return ((data ?? []) as ReminderLog[]).map((l) => ({ ...l, amount: l.amount == null ? null : Number(l.amount) }));
}
