import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendPushToSubs } from "./push";
import { sendWa, waConfigured } from "./whatsapp";
import { emailConfigured, esc, layout, sendEmail } from "./email";

const SITE = () => process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";

/**
 * Kirim pemberitahuan bisnis yang menunggu di biz_outbox (SQL 107) lewat HP (push), WhatsApp, dan/atau email,
 * sesuai pilihan pemilik di Bisnisku › Terhubung. Lonceng sudah terisi sejak di database.
 * WhatsApp hanya ke yang mengizinkan (wa_opt_in), email tidak ke yang berhenti berlangganan (email_opt_out).
 * Dipanggil tiap 5 menit (/api/cron/acara). Diam bila tabel belum ada.
 */
export async function flushBizOutbox(admin: SupabaseClient): Promise<number> {
  const { data, error } = await admin.from("biz_outbox").select("id, user_id, title, body, url, channels").is("sent_at", null).order("created_at").limit(200);
  if (error || !data?.length) return 0;
  const rows = data as { id: string; user_id: string; title: string; body: string | null; url: string | null; channels: string[] }[];
  // Tandai dulu supaya tidak terkirim dua kali bila jadwal berikutnya jalan bersamaan.
  await admin.from("biz_outbox").update({ sent_at: new Date().toISOString() }).in("id", rows.map((r) => r.id));
  const users = [...new Set(rows.map((r) => r.user_id))];
  const wantWa = waConfigured() && rows.some((r) => r.channels.includes("wa"));
  const wantMail = emailConfigured() && rows.some((r) => r.channels.includes("email"));
  const [{ data: subs }, { data: profs }] = await Promise.all([
    admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", users),
    wantWa || wantMail ? admin.from("profiles").select("id, full_name, whatsapp, wa_opt_in, email_opt_out").in("id", users) : Promise.resolve({ data: [] }),
  ]);
  const prof = new Map(((profs ?? []) as { id: string; full_name: string | null; whatsapp: string | null; wa_opt_in: boolean | null; email_opt_out: boolean | null }[]).map((p) => [p.id, p]));
  const emails = new Map<string, string>();
  let sent = 0;
  for (const r of rows) {
    const url = r.url ?? "/bisnis";
    if (r.channels.includes("push")) {
      const mine = (subs ?? []).filter((s) => s.user_id === r.user_id);
      if (mine.length) sent += await sendPushToSubs(admin, mine, { title: r.title, body: (r.body ?? "").slice(0, 180), url, tag: `biz-${r.title.slice(0, 16)}` }).catch(() => 0);
    }
    const p = prof.get(r.user_id);
    if (wantWa && r.channels.includes("wa") && p?.whatsapp && p.wa_opt_in) {
      if (await sendWa(p.whatsapp, `*${r.title}*\n${r.body ?? ""}\n\nBuka: ${SITE()}${url}`)) sent++;
    }
    if (wantMail && r.channels.includes("email") && p && !p.email_opt_out) {
      let to = emails.get(r.user_id);
      if (!to) {
        const { data: u } = await admin.auth.admin.getUserById(r.user_id);
        to = u?.user?.email ?? "";
        emails.set(r.user_id, to);
      }
      if (to) {
        const html = layout(r.title, r.body ?? r.title, `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Halo ${esc((p.full_name ?? "").split(" ")[0] || "Sahabat EClub")},</p><p style="margin:0;font-size:15px;line-height:1.6;">${esc(r.body ?? "")}</p>`, { href: `${SITE()}${url}`, label: "Buka di EClub" }, "Pemberitahuan Bisnisku. Atur kanal pemberitahuan di Bisnisku › Terhubung.");
        if (await sendEmail(to, r.title, html)) sent++;
      }
    }
  }
  return sent;
}
