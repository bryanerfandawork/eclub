import "server-only";
import { panggil, sapa } from "./greet";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendPushToSubs } from "./push";
import { sendEmail, layout, esc } from "./email";
import { sendWa, waConfigured } from "./whatsapp";

/**
 * Satu pengingat ke satu member lewat beberapa jalur sekaligus (SQL 108):
 * lonceng, notifikasi HP, email, WhatsApp. Jalur bisa dimatikan Admin (notify_email / notify_wa / notify_push).
 * Tidak pernah dobel: (member, key, ref) dicatat di retention_log.
 */

export type Channel = "bell" | "push" | "email" | "wa";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";

let cfg: { at: number; email: boolean; wa: boolean; push: boolean } | null = null;
async function channels(db: SupabaseClient) {
  if (cfg && Date.now() - cfg.at < 60_000) return cfg;
  const { data } = await db.from("app_settings").select("key, value").in("key", ["notify_email", "notify_wa", "notify_push"]);
  const on = (k: string) => {
    const v = (data ?? []).find((x) => x.key === k)?.value;
    return v === undefined || v === null || v === true || v === "true";
  };
  cfg = { at: Date.now(), email: on("notify_email"), wa: on("notify_wa"), push: on("notify_push") };
  return cfg;
}

export async function notifyMember(
  db: SupabaseClient,
  uid: string,
  n: { key: string; ref: string; title: string; body: string; url: string; cta?: string; channels: Channel[] },
): Promise<boolean> {
  const { error } = await db.from("retention_log").insert({ user_id: uid, kind: `notif_${n.key}`, ref: n.ref });
  if (error) return false; // sudah pernah dikirim (atau SQL 108 belum dijalankan)
  const c = await channels(db);
  const link = `${SITE}${n.url}`;
  const jobs: Promise<unknown>[] = [];
  if (n.channels.includes("bell")) jobs.push(Promise.resolve(db.from("notifications").insert({ user_id: uid, title: n.title, body: n.body.slice(0, 400), url: n.url })));
  if (n.channels.includes("push") && c.push) {
    jobs.push(
      Promise.resolve(db.from("push_subscriptions").select("id, endpoint, p256dh, auth, user_id").eq("user_id", uid)).then(({ data }) =>
        data?.length ? sendPushToSubs(db, data, { title: n.title, body: n.body.slice(0, 180), url: n.url, tag: `${n.key}-${n.ref}` }) : 0,
      ),
    );
  }
  if ((n.channels.includes("email") && c.email) || (n.channels.includes("wa") && c.wa)) {
    const [{ data: au }, { data: prof }] = await Promise.all([db.auth.admin.getUserById(uid), db.from("profiles").select("full_name, whatsapp").eq("id", uid).maybeSingle()]);
    const name = panggil(prof?.full_name as string | null);
    const email = au?.user?.email;
    if (n.channels.includes("email") && c.email && email) {
      const html = layout(n.title, n.body.slice(0, 120), `<p style="margin:0 0 12px;font-size:15px;line-height:1.7;color:#4a3a35;">${esc(sapa("Halo", name))},</p><p style="margin:0 0 12px;font-size:15px;line-height:1.7;color:#4a3a35;">${esc(n.body)}</p>`, { href: link, label: n.cta ?? "Buka EClub" });
      jobs.push(sendEmail(email, n.title, html));
    }
    const wa = prof?.whatsapp as string | null;
    if (n.channels.includes("wa") && c.wa && wa && waConfigured()) jobs.push(sendWa(wa, `${sapa("Halo", name)} 👋\n\n*${n.title}*\n${n.body}\n\n${link}`));
  }
  await Promise.allSettled(jobs);
  return true;
}
