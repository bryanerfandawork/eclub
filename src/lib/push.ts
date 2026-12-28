import "server-only";
import webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { kindOfTag, type NotifKind } from "./notif-kinds";
import { pageAll } from "./page-all";

const SUBJECT = "mailto:eclubsukses@gmail.com";
let cached: { publicKey: string; privateKey: string } | null = null;

/** Kunci VAPID dibuat sekali lalu disimpan di tabel push_secrets (hanya bisa dibaca service role). */
export async function getVapid(admin?: SupabaseClient | null): Promise<{ publicKey: string; privateKey: string } | null> {
  if (cached) return cached;
  const db = admin ?? createAdminClient();
  if (!db) return null;
  const { data, error } = await db.from("push_secrets").select("key, value").in("key", ["vapid_public", "vapid_private"]);
  if (error) {
    console.error("push_secrets read failed (jalankan SQL 017?)", error.message);
    return null;
  }
  const pub = data?.find((r) => r.key === "vapid_public")?.value;
  const priv = data?.find((r) => r.key === "vapid_private")?.value;
  if (pub && priv) return (cached = { publicKey: pub, privateKey: priv });
  const keys = webpush.generateVAPIDKeys();
  // ignoreDuplicates: kalau dua permintaan bersamaan, yang pertama menang.
  await db.from("push_secrets").upsert([{ key: "vapid_public", value: keys.publicKey }, { key: "vapid_private", value: keys.privateKey }], { onConflict: "key", ignoreDuplicates: true });
  const { data: again } = await db.from("push_secrets").select("key, value").in("key", ["vapid_public", "vapid_private"]);
  const p2 = again?.find((r) => r.key === "vapid_public")?.value;
  const k2 = again?.find((r) => r.key === "vapid_private")?.value;
  return p2 && k2 ? (cached = { publicKey: p2, privateKey: k2 }) : null;
}

export type PushPayload = { title: string; body: string; url?: string; tag?: string; /** Detik pesan masih boleh diantar bila HP mati. Default 6 jam. */ ttl?: number; /** Antar segera walau HP sedang hemat daya (waktu sholat). */ urgent?: boolean };
type Sub = { id: string; endpoint: string; p256dh: string; auth: string; user_id?: string };

// Dibaca ulang paling sering tiap 30 detik, karena jadwal pagi dan malam mengirim satu per satu ke banyak orang.
const offCache = new Map<NotifKind, { at: number; users: Set<string> }>();
async function offUsers(admin: SupabaseClient, kind: NotifKind): Promise<Set<string>> {
  const hit = offCache.get(kind);
  if (hit && Date.now() - hit.at < 30_000) return hit.users;
  const users = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("notif_prefs").select("user_id").contains("off", [kind]).order("user_id").range(from, from + 999);
    if (error) break; // SQL 150 belum dijalankan: semua tetap dikirim.
    for (const r of data ?? []) users.add(r.user_id as string);
    if ((data ?? []).length < 1000) break;
  }
  offCache.set(kind, { at: Date.now(), users });
  return users;
}

/** Buang HP milik member yang mematikan jenis notifikasi ini (SQL 150). */
async function wanted(admin: SupabaseClient, subs: Sub[], tag: string | undefined): Promise<Sub[]> {
  const kind = kindOfTag(tag);
  if (!kind) return subs;
  const off = await offUsers(admin, kind);
  if (!off.size) return subs;
  // Sebagian pemanggil tidak membawa user_id.
  const owner = new Map<string, string>();
  const bare = subs.filter((s) => !s.user_id).map((s) => s.id);
  for (let i = 0; i < bare.length; i += 200) {
    const { data } = await admin.from("push_subscriptions").select("id, user_id").in("id", bare.slice(i, i + 200));
    for (const r of data ?? []) owner.set(r.id as string, r.user_id as string);
  }
  return subs.filter((s) => !off.has(s.user_id ?? owner.get(s.id) ?? ""));
}

/** Kirim ke banyak langganan sekaligus, kecuali yang mematikan jenis ini. Langganan yang sudah tidak berlaku dihapus. */
export async function sendPushToSubs(admin: SupabaseClient, all: Sub[], payload: PushPayload): Promise<number> {
  if (!all.length) return 0;
  const [vapid, subs] = await Promise.all([getVapid(admin), wanted(admin, all, payload.tag)]);
  if (!vapid || !subs.length) return 0;
  webpush.setVapidDetails(SUBJECT, vapid.publicKey, vapid.privateKey);
  const body = JSON.stringify({ title: payload.title, body: payload.body, url: payload.url ?? "/mulai", tag: payload.tag, alert: !!payload.urgent });
  let ok = 0;
  const dead: string[] = [];
  for (let i = 0; i < subs.length; i += 50) {
    const chunk = subs.slice(i, i + 50);
    const res = await Promise.allSettled(chunk.map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: payload.ttl ?? 6 * 3600, urgency: payload.urgent ? "high" : "normal" })));
    res.forEach((r, k) => {
      if (r.status === "fulfilled") ok++;
      else {
        const code = (r.reason as { statusCode?: number })?.statusCode;
        if (code === 404 || code === 410) dead.push(chunk[k].id);
      }
    });
  }
  if (dead.length) await admin.from("push_subscriptions").delete().in("id", dead);
  return ok;
}

/** Ambil langganan sesuai sasaran: semua, Plus, gratis, dan/atau kota tertentu. */
export async function subsFor(admin: SupabaseClient, audience: "all" | "plus" | "free", regency?: string | null, province?: string | null): Promise<Sub[]> {
  const { rows: subs } = await pageAll<Sub & { user_id: string }>((a, b) => admin.from("push_subscriptions").select("id, endpoint, p256dh, auth, user_id").order("id").range(a, b));
  if (!subs.length) return [];
  if (audience === "all" && !regency && !province) return subs;
  const ids = [...new Set(subs.map((s) => s.user_id))];
  const keep = new Set<string>();
  for (let i = 0; i < ids.length; i += 500) {
    let q = admin.from("profiles").select("id, plan, plan_expires_at, regency").in("id", ids.slice(i, i + 500));
    if (regency) q = q.eq("regency", regency);
    else if (province) q = q.eq("province", province);
    const { data } = await q;
    for (const p of data ?? []) {
      const plus = p.plan === "plus" && (!p.plan_expires_at || new Date(p.plan_expires_at) > new Date());
      if (audience === "all" || (audience === "plus" && plus) || (audience === "free" && !plus)) keep.add(p.id);
    }
  }
  return subs.filter((s) => keep.has(s.user_id));
}

/** Pisahkan yang sudah lebih dari 14 hari tidak membuka EClub. Gagal membaca data = dianggap aktif. */
export async function splitAway(admin: SupabaseClient, subs: Sub[]): Promise<{ active: Sub[]; away: Sub[] }> {
  const ids = [...new Set(subs.map((s) => (s as Sub & { user_id?: string }).user_id ?? ""))].filter(Boolean);
  const limit = Date.now() - 14 * 86_400_000;
  const gone = new Set<string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await admin.from("profiles").select("id, last_seen_at, created_at").in("id", ids.slice(i, i + 200));
    for (const p of (data ?? []) as { id: string; last_seen_at: string | null; created_at: string }[]) if (Date.parse(p.last_seen_at ?? p.created_at) < limit) gone.add(p.id);
  }
  const isAway = (s: Sub) => gone.has((s as Sub & { user_id?: string }).user_id ?? "");
  return { active: subs.filter((s) => !isAway(s)), away: subs.filter(isAway) };
}

/** Kunci publik untuk browser (aman dibagikan). null bila server belum siap. */
export async function getVapidPublicKey(): Promise<string | null> {
  try {
    return (await getVapid())?.publicKey ?? null;
  } catch {
    return null;
  }
}
