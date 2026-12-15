import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendPushToSubs } from "./push";
import { tierOf } from "./wa-inbox";
import { reportPeriod } from "./team-report-period";

/**
 * Laporan Aktivitas otomatis (SQL 067): Senin = laporan minggu lalu, tanggal 1 = laporan bulan lalu.
 * Lonceng + notifikasi HP ke pemilik & Pengelola berisi link unduh. Laporan dibuat saat link dibuka
 * (dengan sesi penerima), jadi datanya selalu sesuai hak aksesnya. Tidak dikirim dua kali (notification_log).
 */
export async function sendScheduledReports(admin: SupabaseClient, today: string): Promise<number> {
  const d = new Date(today + "T00:00:00Z");
  const kinds = [...(d.getUTCDay() === 1 ? ["weekly"] : []), ...(d.getUTCDate() === 1 ? ["monthly"] : [])];
  if (!kinds.length) return 0;
  const { data: wss, error } = await admin.from("workspaces").select("id, name, owner_id, report_every").in("report_every", kinds).eq("archived", false).limit(3000);
  if (error || !wss?.length) return 0;
  const { data: feat } = await admin.from("plan_features").select("free_limit").eq("key", "ws_report").maybeSingle();
  const freeOk = !!feat && (feat.free_limit === null || Number(feat.free_limit) > 0);
  let pushed = 0;
  for (const w of wss as { id: string; name: string; owner_id: string; report_every: "weekly" | "monthly" }[]) {
    const { data: owner } = await admin.from("profiles").select("plan, plan_expires_at, pro_until, role").eq("id", w.owner_id).maybeSingle();
    const ownerOk = !!owner && (tierOf(owner as never) !== "free" || ["admin", "super_admin"].includes(String(owner.role)));
    if (!ownerOk && !freeOk) continue;
    const per = reportPeriod(w.report_every === "weekly" ? "minggu-lalu" : "bulan-lalu", null, null, today);
    const kind = `lap_aktivitas_${w.id}_${per.from}`;
    const { data: mem } = await admin.from("workspace_members").select("user_id").eq("workspace_id", w.id).eq("status", "active").in("role", ["owner", "admin"]);
    const memIds = (mem ?? []).map((m) => m.user_id as string);
    // Akun Gratis fokus sebagai pekerja (Ridha 15 Des): link laporan hanya untuk yang paketnya membuka laporan.
    const { data: lp } = freeOk || !memIds.length ? { data: null } : await admin.from("profiles").select("id, plan, plan_expires_at, pro_until, role").in("id", memIds);
    const leaders = freeOk ? memIds : ((lp ?? []) as { id: string; role: string }[]).filter((p) => tierOf(p as never) !== "free" || ["admin", "super_admin"].includes(String(p.role))).map((p) => p.id);
    if (!leaders.length) continue;
    const { data: logged } = await admin.from("notification_log").select("user_id").eq("kind", kind).in("user_id", leaders);
    const skip = new Set((logged ?? []).map((r) => r.user_id as string));
    const to = leaders.filter((u) => !skip.has(u));
    if (!to.length) continue;
    const url = `/tim/${w.id}/laporan?p=${per.key}&dari=${per.from}&sampai=${per.to}`;
    const title = `📄 ${per.name} siap: ${w.name}`.slice(0, 120);
    const body = `Laporan ${per.label} sudah jadi. Ketuk untuk unduh PDF atau PowerPoint.`;
    await admin.from("notifications").insert(to.map((u) => ({ user_id: u, title, body, url })));
    const { data: subs } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", to);
    if (subs?.length) pushed += await sendPushToSubs(admin, subs, { title, body, url, tag: `lap-${w.id}` }).catch(() => 0);
    await admin.from("notification_log").insert(to.map((u) => ({ user_id: u, kind, status: "sent" })));
  }
  return pushed;
}
