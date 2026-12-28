import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { notifyMember } from "./member-notify";
import { FREE_SUB, endEvents, subMessage, subState, subUntilText, wibDays, type Sub, type SubRow } from "./sub";

const COLS = "plan, plan_expires_at, pro_until, trial_ends_at";

/** Langganan member yang sedang login. */
export const getSub = cache(async (): Promise<Sub> => {
  if (isDemoMode) return FREE_SUB;
  const { user, row, ext } = await getMe();
  if (!user) return FREE_SUB;
  if (row && ext) return subState({ plan: row.plan, plan_expires_at: row.plan_expires_at, pro_until: ext.pro_until, trial_ends_at: ext.trial_ends_at } as SubRow);
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select(COLS).eq("id", user.id).maybeSingle();
  return error ? FREE_SUB : subState(data as SubRow | null);
});

export type SubProduct = "plus_monthly" | "plus_yearly" | "plus_pro_monthly" | "plus_pro_yearly";
export type SubPreview = Partial<Record<SubProduct, Sub>>;

/** Keadaan langganan sesudah membeli tiap produk, dihitung database (SQL 146). Kosong bila SQL belum dijalankan. */
export async function getSubPreview(): Promise<SubPreview> {
  if (isDemoMode) return {};
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_plan_preview");
  if (error || !data) return {};
  return Object.fromEntries(
    Object.entries(data as Record<string, { plan_until: string | null; pro_until: string | null }>).map(([k, v]) => [k, subState({ plan: "plus", plan_expires_at: v.plan_until, pro_until: v.pro_until })]),
  );
}

/** "Pro AI aktif sampai ..." untuk pesan lunas (WhatsApp, email, lonceng). */
export async function subUntilFor(db: SupabaseClient, uid: string): Promise<string> {
  const { data } = await db.from("profiles").select(COLS).eq("id", uid).maybeSingle();
  return subUntilText(subState(data as SubRow | null));
}

/** Lonceng + notifikasi HP saat pembayaran lunas. WhatsApp dan email dikirim fungsi masing-masing. */
export async function notifyPaidBell(db: SupabaseClient, orderId: string) {
  try {
    const { data: o } = await db.from("orders").select("id, user_id, title, product").eq("id", orderId).maybeSingle();
    if (!o) return;
    const until = String(o.product).startsWith("plus") ? await subUntilFor(db, o.user_id) : "";
    await notifyMember(db, o.user_id, { key: "paid", ref: o.id, title: "Pembayaran diterima ✅", body: until ? `Terima kasih! ${until}.` : `${o.title} sudah aktif. Terima kasih!`, url: `/pesanan/${o.id}`, channels: ["bell", "push"] });
  } catch (e) {
    console.error("notifyPaidBell", e);
  }
}

/**
 * Pengingat langganan lewat lonceng, HP, dan email (WhatsApp dikirim terpisah di cron pagi).
 * Dipanggil pukul 07.00 WIB, bukan tengah malam, supaya HP member tidak berbunyi saat tidur.
 */
export async function runSubReminders(db: SupabaseClient, opts: { days: number[]; coupon: string; retentionMonths: number | null; until: number }): Promise<number> {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  let sent = 0;
  for (const d of [...new Set([...opts.days, 1, -1])]) {
    const start = Date.parse(`${today}T00:00:00+07:00`) + d * 86_400_000;
    const from = new Date(start).toISOString();
    const to = new Date(start + 86_400_000).toISOString();
    const { data } = await db
      .from("profiles")
      .select(`id, ${COLS}`)
      .eq("plan", "plus")
      .or(`and(plan_expires_at.gte.${from},plan_expires_at.lt.${to}),and(pro_until.gte.${from},pro_until.lt.${to})`)
      .limit(500);
    for (const p of (data ?? []) as unknown as (SubRow & { id: string })[]) {
      if (Date.now() > opts.until) return sent;
      const e = endEvents(p).find((x) => wibDays(x.at) === d);
      // Trial cukup dua kabar: sehari sebelum dan sehari sesudah.
      if (!e || (e.trial && Math.abs(d) !== 1)) continue;
      const m = subMessage(e, d, opts);
      const ok = await notifyMember(db, p.id, { key: "sub_end", ref: `${e.then ? "pro-" : ""}${e.at.slice(0, 10)}-${d}`, ...m, channels: ["bell", "push", "email"] });
      if (ok) sent++;
    }
  }
  return sent;
}
