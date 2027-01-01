import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { closedToday } from "./day-close-server";
import { isMoment, MOMENTS, MOMENT_KEYS, type Moment } from "./dream-daily";
import { todayJakarta } from "./format";
import { sendPushToSubs } from "./push";

type Sub = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };
type Row = { user_id: string; dream_id: string; moment: Moment; dreams: { title: string; status: string } | null };
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const minuteWib = (now: number) => Math.floor((now + 7 * 3600_000) / 60_000) % 1440;

/** Waktu luang yang jamnya baru tiba, paling lama 20 menit lalu. */
export const dueMoments = (min: number): Moment[] => MOMENT_KEYS.filter((k) => min >= MOMENTS[k].at && min < MOMENTS[k].at + 20);

/** Isinya selalu menyebut mimpi dan langkahnya sendiri, karena pengingat yang umum terbukti kurang berpengaruh. */
export function dreamMessage(dream: string, moment: Moment, step: string | null) {
  return {
    title: `✨ ${dream}`.slice(0, 120),
    body: step ? `${MOMENTS[moment].label}: ${step}. Cukup 10 menit.` : `${MOMENTS[moment].label}: pilih satu langkah kecil, cukup 10 menit.`,
  };
}

/**
 * Dipanggil tiap 5 menit (api/cron/acara). Hanya member Plus dan Pro AI yang menyalakannya, sekali sehari, dan hanya bila langkah hari itu belum selesai.
 * reminded_on diisi dulu baru dikirim, jadi tidak pernah dobel.
 */
export async function sendDreamReminders(admin: SupabaseClient, now = Date.now()): Promise<number> {
  const due = dueMoments(minuteWib(now));
  if (!due.length) return 0;
  const today = todayJakarta();
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("dream_focus").select("user_id, dream_id, moment, dreams(title, status)").eq("remind", true).in("moment", due).lt("reminded_on", today).order("user_id").range(from, from + 999);
    if (error) return 0; // SQL 177 belum dijalankan
    rows.push(...((data ?? []) as unknown as Row[]));
    if (!data || data.length < 1000) break;
  }
  const active = rows.filter((r) => r.dreams?.status === "active" && isMoment(r.moment));
  if (!active.length) return 0;
  const { data: feat } = await admin.from("plan_features").select("free_limit, plus_limit").eq("key", "dream_daily").maybeSingle();
  const shut = await closedToday(admin, active.map((r) => r.user_id));

  let sent = 0;
  for (const part of chunk(active.filter((r) => !shut.has(r.user_id)), 100)) {
    const ids = part.map((r) => r.user_id);
    const [prof, daily, steps, subs] = await Promise.all([
      admin.from("profiles").select("id, plan, plan_expires_at, role").in("id", ids),
      admin.from("daily_actions").select("user_id, dream_id, title, done, status").in("user_id", ids).eq("action_date", today).not("dream_action_id", "is", null),
      admin.from("dream_actions").select("dream_id, title").in("dream_id", part.map((r) => r.dream_id)).eq("done", false).order("created_at").limit(1000),
      admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", ids),
    ]);
    const allowed = new Set(
      ((prof.data ?? []) as { id: string; plan: string | null; plan_expires_at: string | null; role: string | null }[])
        .filter((p) => {
          const plus = p.plan === "plus" && (!p.plan_expires_at || Date.parse(p.plan_expires_at) > now);
          return p.role === "admin" || p.role === "super_admin" || (plus ? feat?.plus_limit !== 0 : !!feat && feat.free_limit !== 0);
        })
        .map((p) => p.id),
    );
    const todays = (daily.data ?? []) as { user_id: string; dream_id: string | null; title: string; done: boolean; status: string | null }[];
    const list = part.flatMap((r) => {
      const mine = todays.filter((d) => d.user_id === r.user_id && d.dream_id === r.dream_id && d.status !== "closed");
      const to = ((subs.data ?? []) as Sub[]).filter((s) => s.user_id === r.user_id);
      if (!allowed.has(r.user_id) || !to.length || mine.some((d) => d.done)) return [];
      const step = mine[0]?.title ?? ((steps.data ?? []) as { dream_id: string; title: string }[]).find((s) => s.dream_id === r.dream_id)?.title ?? null;
      return [{ r, to, step }];
    });
    if (!list.length) continue;
    const { data: claimed, error: claimError } = await admin.from("dream_focus").update({ reminded_on: today }).in("user_id", list.map((l) => l.r.user_id)).lt("reminded_on", today).select("user_id");
    if (claimError) console.error("pengingat mimpi", claimError.message);
    const ok = new Set((claimed ?? []).map((c) => c.user_id as string));
    const n = await Promise.all(list.filter((l) => ok.has(l.r.user_id)).map((l) => sendPushToSubs(admin, l.to, { ...dreamMessage(l.r.dreams!.title, l.r.moment, l.step), url: "/today#mimpi", tag: "mimpi-harian", ttl: 7200 }).catch(() => 0)));
    sent += n.reduce((a, b) => a + b, 0);
  }
  return sent;
}
