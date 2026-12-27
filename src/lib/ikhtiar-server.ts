import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getAccount, getLimit, isAdmin } from "./plans";
import { posOfRegency } from "./regency-pos";
import type { Place } from "./prayer";
import { todayJakarta } from "./format";
import { isFaith, stepsFor, type Faith, type IkhtiarReminder, type OwnItem, type Session } from "./ikhtiar";

/** Pilihan agama (SQL 141). null = belum memilih: jangan tampilkan bacaan agama mana pun, minta pilih dulu (Ridha, 27 Des 2026). */
export const getFaith = cache(async (): Promise<Faith | null> => {
  if (isDemoMode) return null;
  const { user } = await getMe();
  if (!user) return null;
  const db = await createClient();
  const [pref, prof] = await Promise.all([db.from("ikhtiar_prefs").select("faith").eq("user_id", user.id).maybeSingle(), db.from("profiles").select("amalan_mode").eq("id", user.id).maybeSingle()]);
  const f = (pref.data as { faith?: string } | null)?.faith;
  if (isFaith(f)) return f;
  // Yang dulu memilih "Afirmasi positif saja" tetap mode umum sampai memilih agama.
  return (prof.data as { amalan_mode?: string } | null)?.amalan_mode === "umum" ? "umum" : null;
});

export type IkhtiarLimits = { /** Penghitung semua bacaan. */ full: boolean; /** Jumlah bacaan sendiri. */ custom: number | null; /** Jumlah bacaan yang boleh diingatkan. */ remind: number | null; /** Jam per pengingat. */ times: number };
export const getIkhtiarLimits = cache(async (): Promise<IkhtiarLimits> => {
  if (isDemoMode) return { full: true, custom: null, remind: null, times: 3 };
  const [full, custom, remind, acc] = await Promise.all([getLimit("ikhtiar_full"), getLimit("ikhtiar_custom"), getLimit("ikhtiar_remind"), getAccount()]);
  if (isAdmin(acc.role)) return { full: true, custom: null, remind: null, times: 3 };
  return { full: full !== 0, custom, remind, times: remind === null ? 3 : 1 };
});

export type IkhtiarState = {
  /** false = SQL 141 belum dijalankan: hitungan tetap jalan di HP, belum tersimpan di akun. */
  ready: boolean;
  uid: string;
  faith: Faith | null;
  /** Izin memasukkan agama ke data member. null = belum ditanya, undefined = SQL 142 belum dijalankan. */
  share?: boolean | null;
  prayOn: boolean;
  place: Place | null;
  push: boolean;
  own: OwnItem[];
  /** Semua yang masih terbuka + yang selesai hari ini. */
  sessions: Session[];
  reminders: IkhtiarReminder[];
  day: string;
  /** Jam server saat data ini dibaca, supaya hitungan yang disimpan sesudahnya tidak tertimpa data lama. */
  at: string;
};

/**
 * Benar-benar memakai Ikhtiar Langit dalam 14 hari terakhir. Ajakan pagi dan sore hanya untuk mereka (Ridha, 27 Des 2026).
 * done = sesi ini sudah diisi.
 */
export async function ikhtiarUse(uid: string, sameSession: (at: string) => boolean): Promise<{ used: boolean; done: boolean }> {
  const db = await createClient();
  const [a, b] = await Promise.all([
    db.from("amalan_logs").select("day, created_at").eq("user_id", uid).gte("day", todayJakarta(-13)).order("created_at", { ascending: false }).limit(50),
    db.from("ikhtiar_amalan_logs").select("day, created_at").eq("user_id", uid).gte("day", todayJakarta(-13)).order("created_at", { ascending: false }).limit(50),
  ]);
  const rows = [...(a.data ?? []), ...(b.data ?? [])] as { day: string; created_at: string }[];
  return { used: rows.length > 0, done: rows.some((r) => r.day === todayJakarta() && sameSession(r.created_at)) };
}

/** Belum pernah mencatat bacaan, amalan, atau hitungan apa pun. Ragu (gagal membaca) = dianggap pernah, supaya tidak mengganggu. */
export async function ikhtiarNever(uid: string): Promise<boolean> {
  const db = await createClient();
  const r = await Promise.all((["amalan_logs", "ikhtiar_amalan_logs", "ikhtiar_sessions"] as const).map((t) => db.from(t).select("*", { count: "exact", head: true }).eq("user_id", uid)));
  return r.every((x) => !x.error && x.count === 0);
}

const SES = "id, set_key, slot, day, steps, status, updated_at";

export const getIkhtiar = cache(async (): Promise<IkhtiarState> => {
  const day = todayJakarta();
  const at = new Date().toISOString();
  if (isDemoMode) {
    const place = { lat: -7.8, lng: 110.36, tz: 420, label: "Kota Yogyakarta" };
    const s1000 = stepsFor("r:shalawat1000")!;
    s1000[0].c = 340;
    const own = [{ id: "11111111-1111-4111-8111-111111111111", title: "Ya Fattah, Ya Razzaq", body: "Dibaca sebelum buka toko.", target: 100 }];
    return {
      ready: true, uid: "demo", faith: null, share: null, prayOn: true, place, push: true, own, day, at,
      sessions: [{ id: "22222222-2222-4222-8222-222222222222", set_key: "r:shalawat1000", slot: "", day, steps: s1000, status: "open", updated_at: new Date(Date.now() - 3 * 3600_000).toISOString() }],
      reminders: [{ id: "33333333-3333-4333-8333-333333333333", set_key: "c:dzikir_pagi", title: "Dzikir pagi", times: ["05:15"], enabled: true }],
    };
  }
  const { user, row } = await getMe();
  const none: IkhtiarState = { ready: false, uid: user?.id ?? "", faith: null, prayOn: false, place: posOfRegency(row?.regency), push: false, own: [], sessions: [], reminders: [], day, at };
  if (!user) return none;
  const db = await createClient();
  const [faith, pref, share, items, ses, rem, place, push] = await Promise.all([
    getFaith(),
    db.from("ikhtiar_prefs").select("pray_on").eq("user_id", user.id).maybeSingle(),
    db.from("ikhtiar_prefs").select("faith_share").eq("user_id", user.id).maybeSingle(),
    db.from("ikhtiar_items").select("*").eq("user_id", user.id).order("created_at").limit(200),
    db.from("ikhtiar_sessions").select(SES).eq("user_id", user.id).or(`status.eq.open,and(status.eq.done,day.eq.${day})`).order("updated_at", { ascending: false }).limit(100),
    db.from("ikhtiar_reminders").select("id, set_key, title, times, enabled").eq("user_id", user.id).order("created_at").limit(100),
    db.from("reminder_places").select("lat, lng, tz, label").eq("user_id", user.id).maybeSingle(),
    db.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);
  const p = place.data as Place | null;
  const base = { ...none, faith, share: share.error ? undefined : ((share.data as { faith_share: boolean | null } | null)?.faith_share ?? null), place: p ? { ...p, lat: Number(p.lat), lng: Number(p.lng), tz: Number(p.tz) } : none.place, push: !!push.count };
  if (ses.error || pref.error) return base;
  // Dzikir sesudah sholat hanya untuk harinya sendiri. Yang kemarin tidak ditagih.
  const sessions = ((ses.data ?? []) as Session[]).filter((s) => !s.slot || s.day === day);
  return { ...base, ready: true, prayOn: !!(pref.data as { pray_on?: boolean } | null)?.pray_on, own: (items.data ?? []) as OwnItem[], sessions, reminders: (rem.data ?? []) as IkhtiarReminder[] };
});
