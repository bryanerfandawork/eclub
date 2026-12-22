import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayJakarta, hourWib } from "./format";
import { sendPushToSubs } from "./push";
import { daysUntil, lockedIds, shouldRemind, type Reminder } from "./reminder";

const rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;
type Row = Reminder & { user_id: string };
type Sub = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/** Batas paket tiap pemilik pengingat (dipakai server tanpa sesi login). */
async function accessOf(admin: SupabaseClient, ids: string[]) {
  const { data: feats } = await admin.from("plan_features").select("key, free_limit, plus_limit").in("key", ["reminder", "reminder_smart"]);
  const f = (key: string) => (feats ?? []).find((x) => x.key === key) as { free_limit: number | null; plus_limit: number | null } | undefined;
  const out = new Map<string, { max: number | null; smart: boolean }>();
  for (const part of chunk(ids, 200)) {
    const { data } = await admin.from("profiles").select("id, plan, plan_expires_at, role").in("id", part);
    for (const p of (data ?? []) as { id: string; plan: string | null; plan_expires_at: string | null; role: string | null }[]) {
      const plus = (p.plan === "plus" && (!p.plan_expires_at || Date.parse(p.plan_expires_at) > Date.now())) || p.role === "admin" || p.role === "super_admin";
      const max = plus ? (f("reminder")?.plus_limit ?? null) : f("reminder") ? f("reminder")!.free_limit : 1;
      const smart = plus ? f("reminder_smart")?.plus_limit !== 0 : f("reminder_smart") ? f("reminder_smart")!.free_limit !== 0 : false;
      out.set(p.id, { max, smart });
    }
  }
  return out;
}

export function reminderMessage(r: Pick<Reminder, "emoji" | "title" | "amount" | "due_date" | "flow">, today: string) {
  const n = daysUntil(today, r.due_date);
  const when = n === 0 ? "hari ini" : n === 1 ? "besok" : n > 1 ? `${n} hari lagi` : `lewat ${-n} hari`;
  const money = r.amount && r.flow !== "none" ? `${rp(r.amount)}. ` : "";
  return { title: `${r.emoji} ${r.title}: ${when}`.slice(0, 120), body: `${money}Sudah beres? Buka lalu tekan Selesai.` };
}

/**
 * Dipanggil tiap 5 menit (api/cron/acara). Tiap pengingat paling banyak sekali sehari, mulai jam yang dipilih (WIB).
 * Dicatat dulu di reminder_sent baru dikirim, jadi tidak pernah dobel. Beberapa pengingat satu orang = satu notifikasi HP.
 */
export async function sendReminders(admin: SupabaseClient): Promise<number> {
  const today = todayJakarta();
  const hour = hourWib();
  if (hour < 5 || hour > 21) return 0;
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("reminders").select("*").eq("status", "active").order("id").range(from, from + 999);
    if (error) return 0; // SQL 118 belum dijalankan
    rows.push(...((data ?? []) as Row[]));
    if (!data || data.length < 1000) break;
  }
  // Saring longgar dulu (tanpa membaca paket), supaya ringan.
  const maybe = rows.filter((r) => (r.remind_hour <= hour || hour >= 7) && (shouldRemind(r, today, true) || shouldRemind(r, today, false)));
  if (!maybe.length) return 0;
  const sentIds = new Set<string>();
  for (const part of chunk(maybe.map((r) => r.id), 200)) {
    const { data } = await admin.from("reminder_sent").select("reminder_id").eq("sent_on", today).in("reminder_id", part);
    for (const s of data ?? []) sentIds.add(s.reminder_id as string);
  }
  const fresh = maybe.filter((r) => !sentIds.has(r.id));
  if (!fresh.length) return 0;
  const users = [...new Set(fresh.map((r) => r.user_id))];
  const access = await accessOf(admin, users);
  const due = fresh.filter((r) => {
    const a = access.get(r.user_id) ?? { max: 1, smart: false };
    // Gratis: hari H saja mulai 07.00, dan hanya pengingat yang tidak dijeda. Plus: jam pilihan sendiri.
    if (hour < (a.smart ? r.remind_hour : 7)) return false;
    return !lockedIds(rows.filter((x) => x.user_id === r.user_id), a.max).has(r.id) && shouldRemind(r, today, a.smart);
  });
  if (!due.length) return 0;

  const { data: claimed, error } = await admin
    .from("reminder_sent")
    .upsert(due.map((r) => ({ reminder_id: r.id, sent_on: today })), { onConflict: "reminder_id,sent_on", ignoreDuplicates: true })
    .select("reminder_id");
  if (error) return 0;
  const ok = new Set((claimed ?? []).map((c) => c.reminder_id as string));
  const list = due.filter((r) => ok.has(r.id));
  if (!list.length) return 0;
  await admin.from("notifications").insert(list.map((r) => ({ user_id: r.user_id, ...reminderMessage(r, today), url: `/pengingat/${r.id}` })));

  const subs: Sub[] = [];
  for (const part of chunk([...new Set(list.map((r) => r.user_id))], 200)) {
    const { data } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", part);
    subs.push(...((data ?? []) as Sub[]));
  }
  let pushed = 0;
  for (const uid of new Set(list.map((r) => r.user_id))) {
    const mine = subs.filter((s) => s.user_id === uid);
    if (!mine.length) continue;
    const items = list.filter((r) => r.user_id === uid);
    const msg =
      items.length === 1
        ? { ...reminderMessage(items[0], today), url: `/pengingat/${items[0].id}` }
        : { title: `🔔 ${items.length} pengingat perlu dicek`, body: items.map((r) => r.title).join(", ").slice(0, 160), url: "/pengingat" };
    pushed += await sendPushToSubs(admin, mine, { ...msg, tag: "pengingat" }).catch(() => 0);
  }
  await admin.from("reminder_sent").delete().lt("sent_on", todayJakarta(-3));
  return pushed;
}

/** Baris pengingat untuk ringkasan pagi WhatsApp (Pro AI): yang perlu diingat hari ini. */
export async function reminderBrief(admin: SupabaseClient, uid: string): Promise<string[]> {
  const today = todayJakarta();
  const { data, error } = await admin.from("reminders").select("*").eq("user_id", uid).eq("status", "active").order("due_date").limit(200);
  if (error) return [];
  return ((data ?? []) as Reminder[])
    .filter((r) => shouldRemind(r, today, true))
    .slice(0, 8)
    .map((r) => {
      const n = daysUntil(today, r.due_date);
      return `• ${r.emoji} ${r.title} (${n === 0 ? "hari ini" : n > 0 ? `${n} hari lagi` : `lewat ${-n} hari`})${r.amount && r.flow !== "none" ? ` ${rp(Number(r.amount))}` : ""}`;
    });
}
