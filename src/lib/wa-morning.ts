import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayJakarta } from "./format";
import { sendWa, waConfigured } from "./whatsapp";
import { morningBrief, waAllowedTiers, waCan } from "./wa-inbox";

/** Paling banyak dikirim per putaran (tiap 5 menit): ±12 × 1,5 detik, jauh di bawah batas 60 detik. */
const PER_RUN = 12;

/**
 * Ringkasan pagi lewat WA untuk member yang mendapat Asisten WhatsApp (Admin > Paket, fitur wa_assistant).
 * Syarat: nomor WA tersimpan + izin notifikasi WA (wa_opt_in) + tidak membalas "stop pagi" (wa_daily).
 * Jam mulai: Admin > Paket > Pengaturan (wa_morning_hour, default 06.00 WIB), dikirim sampai jam 10.00.
 */
export async function sendMorningBriefs(admin: SupabaseClient): Promise<number> {
  if (!waConfigured()) return 0;
  const { data: cfg } = await admin.from("app_settings").select("key, value").in("key", ["wa_morning", "wa_morning_hour", "wa_inbox"]);
  const get = (k: string) => (cfg ?? []).find((c) => c.key === k)?.value as unknown;
  const off = (v: unknown) => v === false || v === "false";
  // Butuh "Isi lewat WhatsApp" aktif (webhook terpasang), supaya balasan member benar-benar tercatat.
  if (off(get("wa_morning")) || !(get("wa_inbox") === true || get("wa_inbox") === "true")) return 0;
  const hour = Math.min(10, Math.max(4, Number(get("wa_morning_hour")) || 6));
  const nowHour = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" }));
  if (nowHour < hour || nowHour >= 11) return 0;

  const today = todayJakarta();
  const kind = `wa_pagi_${today}`;
  const tiers = await waAllowedTiers(admin);
  const { data: profs } = await admin
    .from("profiles")
    .select("id, full_name, whatsapp, plan, plan_expires_at, pro_until, role, wa_opt_in, wa_daily")
    .not("whatsapp", "is", null)
    .eq("wa_opt_in", true)
    .or(`plan.eq.plus,role.in.(admin,super_admin)${tiers.has("free") ? ",plan.eq.free,plan.is.null" : ""}`)
    .limit(2000);
  type P = { id: string; full_name: string | null; whatsapp: string; plan: string | null; plan_expires_at: string | null; pro_until: string | null; role: string | null; wa_daily: boolean | null };
  const list = ((profs ?? []) as P[]).filter((p) => p.wa_daily !== false && waCan(p, tiers));
  if (!list.length) return 0;
  const sent = new Set<string>();
  for (let i = 0; i < list.length; i += 200) {
    const { data } = await admin.from("notification_log").select("user_id").eq("kind", kind).in("user_id", list.slice(i, i + 200).map((p) => p.id));
    for (const r of data ?? []) sent.add(r.user_id as string);
  }
  let n = 0;
  const started = Date.now();
  for (const p of list) {
    if (n >= PER_RUN || Date.now() - started > 35_000) break;
    if (sent.has(p.id)) continue;
    // Tandai dulu supaya putaran berikutnya tidak mengirim dobel walau pengiriman lambat.
    await admin.from("notification_log").insert({ user_id: p.id, kind, status: "pending" });
    const ok = await sendWa(p.whatsapp, await morningBrief(admin, p.id, p.full_name ?? ""));
    await admin.from("notification_log").update({ status: ok ? "sent" : "failed" }).eq("user_id", p.id).eq("kind", kind);
    n++;
    await new Promise((r) => setTimeout(r, 800));
  }
  return n;
}
