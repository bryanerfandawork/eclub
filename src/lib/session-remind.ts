import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { notifyMember } from "./member-notify";

const MIN = 60_000;
/** Paling jauh 65 menit sebelum mulai, supaya putaran 5 menit selalu menangkap tanda "1 jam lagi". */
const AHEAD = 65 * MIN;
/** Kurang dari 5 menit: orangnya sudah di dalam atau sudah terlambat diingatkan. */
const LAST = 5 * MIN;

export const jamWib = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB";

/** Sisa waktunya dibulatkan ke 5 menit: "1 jam lagi", "35 menit lagi". */
export function soonText(ms: number) {
  const m = Math.max(5, Math.round(ms / MIN / 5) * 5);
  return m >= 60 ? "1 jam lagi" : `${m} menit lagi`;
}

type Item = { uid: string; key: "mentoring_mulai" | "event_mulai"; ref: string; title: string; body: string; url: string };

/**
 * Sesi mentoring dan event EClub yang sebentar lagi mulai: lonceng + HP, sekitar 1 jam sebelumnya.
 * Pengingat pagi (api/cron/daily) tidak menjangkau yang baru memesan siang hari, karena itu ada yang kedua ini.
 * Dipanggil tiap 5 menit (api/cron/acara). Dicatat di retention_log oleh notifyMember, jadi sekali saja per sesi.
 * Judulnya jangan diawali ⏰: di lonceng, kabar ⏰ menyala lagi setiap hari sampai pekerjaannya beres (notif_refresh).
 * Yang baru saja mendapat pengingat pagi (kurang dari 3 jam lalu) tidak dikabari lagi.
 */
export async function sendSessionReminders(db: SupabaseClient, now = Date.now(), untilMs = now + 30_000): Promise<number> {
  // 07.00 sampai 07.10 WIB pengingat pagi sedang berjalan: tunggu, supaya sesi jam 8 tidak dikabari dua kali.
  const min = Math.floor(now / MIN + 7 * 60) % 1440;
  if (min >= 420 && min < 430) return 0;
  const from = new Date(now + LAST).toISOString();
  const to = new Date(now + AHEAD).toISOString();
  const [books, evs] = await Promise.all([
    db.from("mentoring_bookings").select("id, user_id, mentoring_slots!inner(mentor, starts_at, meet_link)").eq("status", "confirmed").gt("mentoring_slots.starts_at", from).lte("mentoring_slots.starts_at", to).limit(200),
    db.from("events").select("id, title, starts_at, meet_link, location").gt("starts_at", from).lte("starts_at", to).limit(20),
  ]);
  const list: Item[] = [];
  for (const b of (books.data ?? []) as unknown as { id: string; user_id: string; mentoring_slots: { mentor: string; starts_at: string; meet_link: string | null } }[]) {
    const s = b.mentoring_slots;
    list.push({
      uid: b.user_id, key: "mentoring_mulai", ref: `${b.id}_${Date.parse(s.starts_at)}`, url: "/mentoring",
      title: `🗓️ Mentoring ${soonText(Date.parse(s.starts_at) - now)}, jam ${jamWib(s.starts_at)}`,
      body: `Bersama ${s.mentor}. ${s.meet_link ? "Ketuk untuk membuka link-nya." : "Ketuk untuk melihat detailnya."} Siapkan 1 hal yang paling ingin dibahas.`,
    });
  }
  for (const e of (evs.data ?? []) as { id: string; title: string; starts_at: string; meet_link: string | null; location: string | null }[]) {
    const { data: regs } = await db.from("event_registrations").select("user_id").eq("event_id", e.id).eq("status", "confirmed").order("user_id").limit(1000);
    for (const r of regs ?? [])
      list.push({
        uid: r.user_id as string, key: "event_mulai", ref: `${e.id}_${Date.parse(e.starts_at)}`, url: "/event",
        title: `🎤 ${e.title.slice(0, 70)} mulai ${soonText(Date.parse(e.starts_at) - now)}`,
        body: `Jam ${jamWib(e.starts_at)}${e.location ? ` di ${e.location.slice(0, 80)}` : ""}. ${e.meet_link ? "Ketuk untuk membuka link-nya." : "Sampai jumpa di sana."}`,
      });
  }
  if (!list.length) return 0;

  // Sudah dikabari (oleh putaran sebelumnya atau pengingat pagi yang baru saja terkirim)?
  const told = new Set<string>();
  const users = [...new Set(list.map((l) => l.uid))];
  const since = new Date(now - 3 * 60 * MIN).toISOString();
  for (let i = 0; i < users.length; i += 200) {
    const ids = users.slice(i, i + 200);
    const [a, b] = await Promise.all([
      db.from("retention_log").select("user_id, kind, ref").in("user_id", ids).in("kind", ["notif_mentoring_mulai", "notif_event_mulai"]).in("ref", [...new Set(list.map((l) => l.ref))].slice(0, 220)),
      db.from("notification_log").select("user_id, kind").in("user_id", ids).gte("created_at", since).or("kind.eq.mentoring_reminder,kind.like.event_%"),
    ]);
    for (const r of a.data ?? []) told.add(`${r.user_id}|${r.ref}`);
    for (const r of (b.data ?? []) as { user_id: string; kind: string }[]) {
      if (r.kind === "mentoring_reminder") told.add(`${r.user_id}|mentoring_mulai`);
      else if (r.kind.endsWith("_h0")) told.add(`${r.user_id}|${r.kind.slice(6, -3)}`);
    }
  }
  const todo = list.filter((l) => !told.has(`${l.uid}|${l.ref}`) && !told.has(`${l.uid}|${l.key}`) && !(l.key === "event_mulai" && told.has(`${l.uid}|${l.ref.split("_")[0]}`)));
  let sent = 0;
  for (let i = 0; i < todo.length && Date.now() < untilMs; i += 20) {
    const ok = await Promise.all(todo.slice(i, i + 20).map((l) => notifyMember(db, l.uid, { key: l.key, ref: l.ref, title: l.title, body: l.body, url: l.url, channels: ["bell", "push"] }).catch(() => false)));
    sent += ok.filter(Boolean).length;
  }
  return sent;
}
