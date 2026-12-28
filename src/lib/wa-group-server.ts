import "server-only";
import { panggil, sapa } from "./greet";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { WA_GROUP, waGroupGrace, type WaGroup, type WaGroupKind } from "./wa-group";
import { COMMUNITY_WA_DEFAULT, communityWaUrl } from "./plans";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";

/** Grup WA yang boleh diikuti orang ini. Kosong bila tidak berhak, link belum diisi, atau SQL 129 belum dijalankan. */
export const getMyWaGroups = cache(async (): Promise<WaGroup[]> => {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_wa_groups");
  return error || !Array.isArray(data) ? [] : (data as WaGroup[]);
});

/**
 * Kalimat ajakan + link grup untuk disisipkan ke pesan WhatsApp. "" bila tidak perlu:
 * link kosong, tidak berhak, atau sudah bergabung. once = hanya sekali seumur keanggotaan.
 */
export async function waGroupInviteText(db: SupabaseClient, userId: string, kind: WaGroupKind, once = false): Promise<string> {
  const [{ data: g }, { data: ok }, { data: m }] = await Promise.all([
    db.from("wa_groups").select("url").eq("kind", kind).maybeSingle(),
    db.rpc("_wa_group_ok", { p_user: userId }),
    db.from("wa_group_members").select("joined_at, removed_at, wa_sent_at").eq("user_id", userId).eq("kind", kind).maybeSingle(),
  ]);
  if (!g?.url || ok !== true) return "";
  if (m && !m.removed_at && (m.joined_at || (once && m.wa_sent_at))) return "";
  await db.from("wa_group_members").upsert({ user_id: userId, kind, wa_sent_at: new Date().toISOString(), joined_at: null, removed_at: null, lapsed_at: null }, { onConflict: "user_id,kind" });
  return `\n\n🌱 *${WA_GROUP[kind].title}*\n${WA_GROUP[kind].body}\nGabung di sini: ${g.url}`;
}

const DAY = 86_400_000;
type Row = { user_id: string; kind: WaGroupKind; lapsed_at: string };

/**
 * Ajakan aktif lagi untuk anggota grup yang langganannya habis (dipanggil cron harian, SQL 129).
 * Hari ke-1 sudah ada pengingat perpanjangan biasa. Di sini: hari ke-7, 3 hari sebelum masa tenggang habis,
 * dan saat habis (diarahkan ke komunitas umum). Satu orang satu pesan walau ikut dua grup.
 * Masa tenggang 0 = biarkan di grup, tanpa pesan.
 */
export async function sendWaGroupReminders(db: SupabaseClient, max: number, coupon: string, send: (wa: string, msg: string) => Promise<boolean>): Promise<number> {
  const { error } = await db.rpc("wa_group_sweep");
  if (error || max <= 0) return 0;
  const { data: cfg } = await db.from("app_settings").select("key, value").in("key", ["wa_group_grace_days", "community_wa_url"]);
  const settings: Record<string, unknown> = { community_wa_url: COMMUNITY_WA_DEFAULT, ...Object.fromEntries((cfg ?? []).map((r) => [r.key, r.value])) };
  const grace = waGroupGrace(settings.wa_group_grace_days);
  if (!grace) return 0;
  const community = communityWaUrl(settings);
  const { data } = await db
    .from("wa_group_members")
    .select("user_id, kind, lapsed_at")
    .is("removed_at", null)
    .not("lapsed_at", "is", null)
    .or("joined_at.not.is.null,clicked_at.not.is.null")
    .gt("lapsed_at", new Date(Date.now() - (grace + 7) * DAY).toISOString())
    .order("lapsed_at")
    .limit(500);
  const byUser = new Map<string, Row[]>();
  for (const r of (data ?? []) as Row[]) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]);

  let sent = 0;
  for (const [uid, rows] of byUser) {
    if (sent >= max) break;
    const days = Math.floor((Date.now() - Date.parse(rows[0].lapsed_at)) / DAY);
    const stage = days >= grace ? "pindah" : days >= grace - 3 ? "akhir" : days >= 7 ? "ajak" : null;
    if (!stage) continue;
    const kind = `wagrup_${stage}`;
    const { data: logs } = await db.from("notification_log").select("id").eq("user_id", uid).eq("kind", kind).gte("created_at", rows[0].lapsed_at).limit(1);
    if (logs?.length) continue;
    const { data: p } = await db.from("profiles").select("full_name, whatsapp").eq("id", uid).maybeSingle();
    if (!p?.whatsapp) continue;
    const name = panggil(p.full_name as string | null);
    const groups = rows.map((r) => WA_GROUP[r.kind].name).join(" dan ");
    const left = Math.max(1, grace - days);
    const msg =
      stage === "ajak"
        ? `${sapa("Halo", name)}, apa kabar? 🌱\n\nLangganan EClub Anda sedang berhenti, tapi semua data Anda masih aman dan Anda masih bersama kami di grup *${groups}*.\n\nMau lanjut lagi? Tinggal aktifkan di sini: ${SITE}/paket${coupon}`
        : stage === "akhir"
          ? `${sapa("Halo", name)} 👋\n\nGrup *${groups}* khusus untuk yang langganannya aktif. Tempat Anda masih kami simpan ${left} hari lagi.\n\nAktifkan lagi supaya tetap di grup: ${SITE}/paket${coupon}`
          : `${sapa("Halo", name)}, terima kasih sudah bertumbuh bersama di grup *${groups}* 🙏\n\nKarena langganannya belum aktif lagi, sebentar lagi admin akan mengeluarkan Anda dari grup itu.${community ? ` Kita tetap bisa bersama di Komunitas EClub, gratis untuk semua:\n${community}` : ""}\n\nKapan pun Anda aktif lagi, grupnya terbuka kembali untuk Anda: ${SITE}/paket`;
    const ok = await send(p.whatsapp as string, msg);
    await db.from("notification_log").insert({ user_id: uid, kind, status: ok ? "sent" : "failed" });
    if (ok) sent++;
    await new Promise((r) => setTimeout(r, 700));
  }
  return sent;
}
