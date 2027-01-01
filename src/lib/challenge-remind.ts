import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { closedToday } from "./day-close-server";
import { todayJakarta } from "./format";
import { sendPushToSubs, type PushPayload } from "./push";
import { posOfRegency } from "./regency-pos";
import type { Place } from "./prayer";
import { addDays, isPrayer, progressOf, remindDue, scheduled, withPrayer, type Challenge, type DayLog, type RemindAt } from "./challenge";

const COLS = "id, user_id, tpl, title, emoji, category, kind, unit, target, slots, weekdays, at_hour, goal_days, start_date, resumed_on, remind, status";
type Row = Challenge & { user_id: string };
type Sub = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/** Lokasi beberapa anggota sekaligus: pilihan sendiri, selain itu kota di profil. */
export async function placesOf(admin: SupabaseClient, ids: string[]) {
  const out = new Map<string, Place>();
  await Promise.all(
    chunk(ids, 200).map(async (part) => {
      const [own, prof] = await Promise.all([
        admin.from("reminder_places").select("user_id, lat, lng, tz, label").in("user_id", part),
        admin.from("profiles").select("id, regency").in("id", part),
      ]);
      for (const p of (prof.data ?? []) as { id: string; regency: string | null }[]) {
        const at = posOfRegency(p.regency);
        if (at) out.set(p.id, at);
      }
      for (const p of (own.data ?? []) as (Place & { user_id: string })[]) out.set(p.user_id, { lat: Number(p.lat), lng: Number(p.lng), tz: Number(p.tz), label: p.label });
    }),
  );
  return out;
}

const SHOLAT = ["Berhenti sebentar, yuk. Pekerjaan bisa menunggu.", "Tarik napas, ambil wudhu, lalu lanjut lagi nanti.", "Waktunya bertemu Yang memberi semua ini.", "Sebentar saja, dan hati jadi lebih ringan."];
const UMUM = ["Satu langkah kecil untuk hari ini, yuk.", "Tidak perlu hebat, cukup hadir.", "Kurang dari 1 menit untuk mengisinya.", "Dirimu yang nanti akan berterima kasih."];
const pick = (l: string[], n: number) => l[Math.abs(n) % l.length];

/** Isi satu notifikasi. Beberapa tantangan pada menit yang sama digabung jadi satu. */
export function reminderText(list: { c: Challenge; r: RemindAt }[], seed: number): Pick<PushPayload, "title" | "body"> {
  // Waktu sholat selalu yang utama.
  const main = list.find((x) => isPrayer(x.c)) ?? list[0];
  const { c, r } = main;
  const more = list.filter((x) => x !== main && !(isPrayer(x.c) && isPrayer(c)));
  const also = more.length ? ` Juga: ${more.map((x) => x.c.title).join(", ")}.` : "";
  if (isPrayer(c)) {
    const before = Number(c.remind?.before) || 0;
    const jamaah = list.some((x) => x.c.tpl === "jamaah");
    return before
      ? { title: `🕌 ${before} menit lagi ${r.label}`, body: `${r.label} pukul ${r.at}. ${jamaah ? "Yuk siap-siap berjamaah." : "Yuk siap-siap."}${also}` }
      : { title: `🕌 Waktu ${r.label}, ${r.at}`, body: `${jamaah ? "Yuk berjamaah. " : ""}${pick(SHOLAT, seed)}${also}` };
  }
  return { title: `${c.emoji} ${c.title}${r.label ? ` · ${r.label}` : ""}`, body: `${pick(UMUM, seed)}${also}` };
}

/**
 * Dipanggil tiap 5 menit (api/cron/acara). Hanya tantangan yang pengingatnya dinyalakan, belum diisi, dan waktunya
 * baru tiba (paling lama 15 menit lalu). Setiap pengingat dicatat dulu di challenge_reminded, jadi tidak pernah dobel.
 */
export async function sendChallengeReminders(admin: SupabaseClient, now = Date.now()): Promise<number> {
  const day = todayJakarta();
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("challenges").select(COLS).eq("status", "active").contains("remind", { on: true }).order("id").range(from, from + 999);
    if (error) return 0;
    rows.push(...((data ?? []) as unknown as Row[]));
    if (!data || data.length < 1000) break;
  }
  if (!rows.length) return 0;
  const places = await placesOf(admin, [...new Set(rows.map((r) => r.user_id))]);
  // Saring dulu dari jamnya saja (tanpa membaca laporan), supaya ringan di putaran yang kosong.
  const blank = (c: Row): Challenge => ({ ...c, logs: {}, done_count: 0, last_done: addDays(day, -1), dream: null } as Challenge);
  const near = rows.filter((c) => remindDue(blank(c), day, places.get(c.user_id) ?? null, now));
  if (!near.length) return 0;

  // Laporan hari ini + kapan terakhir diisi.
  const logs = new Map<string, Record<string, DayLog>>();
  const last = new Map<string, string>();
  await Promise.all(
    chunk(near.map((c) => c.id), 100).map(async (ids) => {
      const { data } = await admin.from("challenge_logs").select("challenge_id, log_date, done, value, slots").in("challenge_id", ids).gte("log_date", addDays(day, -8)).limit(1000);
      for (const l of (data ?? []) as ({ challenge_id: string; log_date: string } & DayLog)[]) {
        if (l.log_date === day) logs.set(l.challenge_id, { [day]: { done: l.done, value: l.value, slots: l.slots ?? [], feel: null, note: null } });
        if (l.done && l.log_date > (last.get(l.challenge_id) ?? "")) last.set(l.challenge_id, l.log_date);
      }
    }),
  );
  // Harinya sudah ditutup (SQL 176): ajakan mengisi berhenti sampai besok. Waktu sholat tetap diingatkan.
  const shut = await closedToday(admin, [...new Set(near.map((c) => c.user_id))]);
  const due: { c: Row; r: RemindAt }[] = [];
  for (const c of near) {
    if (shut.has(c.user_id) && !isPrayer(c)) continue;
    const full = { ...blank(c), logs: logs.get(c.id) ?? {}, last_done: last.get(c.id) ?? null } as Challenge;
    const r = remindDue(full, day, places.get(c.user_id) ?? null, now);
    if (r) due.push({ c, r });
  }
  if (!due.length) return 0;

  const subs = new Map<string, Sub[]>();
  await Promise.all(
    chunk([...new Set(due.map((d) => d.c.user_id))], 200).map(async (ids) => {
      const { data } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", ids);
      for (const s of (data ?? []) as Sub[]) subs.set(s.user_id, [...(subs.get(s.user_id) ?? []), s]);
    }),
  );
  const byUser = new Map<string, typeof due>();
  for (const d of due) if (subs.has(d.c.user_id)) byUser.set(d.c.user_id, [...(byUser.get(d.c.user_id) ?? []), d]);

  let sent = 0;
  const started = Date.now();
  // 25 orang sekaligus. Yang belum sempat dikirim diambil putaran 5 menit berikutnya.
  for (const part of chunk([...byUser], 25)) {
    if (Date.now() - started > 25_000) break;
    const { data: claimed, error } = await admin
      .from("challenge_reminded")
      .upsert(part.flatMap(([, l]) => l.map(({ c, r }) => ({ challenge_id: c.id, log_date: day, k: r.k }))), { onConflict: "challenge_id,log_date,k", ignoreDuplicates: true })
      .select("challenge_id");
    if (error) return sent; // SQL 117 belum dijalankan
    const ok = new Set((claimed ?? []).map((x) => x.challenge_id as string));
    const n = await Promise.all(
      part.map(([uid, l]) => {
        const list = l.filter((d) => ok.has(d.c.id));
        if (!list.length) return 0;
        const seed = Math.floor(now / 86_400_000) + list[0].r.min;
        return sendPushToSubs(admin, subs.get(uid)!, { ...reminderText(list, seed), url: "/today", tag: "tantangan", ttl: 2700, urgent: list.some((d) => isPrayer(d.c)) }).catch(() => 0);
      }),
    );
    sent += n.reduce((a, b) => a + b, 0);
  }
  await admin.from("challenge_reminded").delete().lt("log_date", addDays(day, -3));
  return sent;
}

/** Baris tantangan untuk ringkasan pagi WhatsApp (sekali sehari, jadi satu pesan dengan rencana & kebiasaan). */
export async function challengeBrief(admin: SupabaseClient, uid: string): Promise<string[]> {
  const day = todayJakarta();
  const { data, error } = await admin.from("challenges").select(`${COLS}, challenge_logs(count)`).eq("user_id", uid).eq("status", "active").eq("challenge_logs.done", true).order("created_at");
  if (error || !data?.length) return [];
  const rows = (data as unknown as (Row & { challenge_logs: { count: number }[] })[]).filter((c) => scheduled(c, day) && c.start_date <= day);
  const place = rows.some(isPrayer) ? (await placesOf(admin, [uid])).get(uid) ?? null : null;
  return rows.map((r) => {
    const c = withPrayer({ ...r, logs: {}, done_count: Number(r.challenge_logs?.[0]?.count ?? 0), last_done: null } as Challenge, day, place);
    const p = progressOf(c, day);
    const times = isPrayer(c) && c.slots[0]?.at ? `\n   ${c.slots.map((s) => `${s.t} ${s.at}`).join(" · ")}` : "";
    return `${c.emoji} ${c.title} (hari ${p.dayNo} dari ${c.goal_days})${times}`;
  });
}
