import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { placesOf } from "./challenge-remind";
import { closedToday } from "./day-close-server";
import { todayJakarta } from "./format";
import { WORDS, chainOf, inFaith, isFaith, type Faith, isFreeSet, readingOf, rib, sum, type Session } from "./ikhtiar";
import { deedOf, onDay } from "./deeds";
import { sameTpl } from "./amalanku";
import { clock, localNow, prayerTimes, type PrayerKey } from "./prayer";
import { quranOn } from "./plans";
import { namaAyat } from "./quran";
import { sendPushToSubs, type PushPayload } from "./push";

type Sub = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };
type Rem = { id: string; user_id: string; set_key: string; title: string; times: string[]; created_at: string };
type Due = { uid: string; day: string; k: string; msg: PushPayload };
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const WIB = 420;
/** Pengingat dianggap baru tiba paling lama 15 menit lalu (jadwal berjalan tiap 5 menit). */
const FRESH = 15;
const SLOT_NAME: Record<PrayerKey, string> = { subuh: "Subuh", dzuhur: "Dzuhur", ashar: "Ashar", maghrib: "Maghrib", isya: "Isya" };
const PRAY = ["Sesudah sholat, dzikir 33x menunggumu.", "Tarik napas, ambil wudhu, lalu lanjut lagi nanti.", "Sebentar saja, dan hati jadi lebih ringan.", "Pekerjaan bisa menunggu. Yuk sholat dulu."];
const SOFT = ["Sebentar saja, hati jadi lebih tenang.", "Pelan-pelan saja, yang penting rutin.", "Yuk berhenti sebentar untuk ikhtiar langit."];

/** Baca semua baris, 1.000 per halaman. null = tabel belum ada (SQL 141 belum dijalankan). */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[] | null> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) return null;
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

/** Batas pengingat bacaan tiap anggota menurut paketnya (Admin > Paket). null = tanpa batas. */
async function limitsOf(admin: SupabaseClient, ids: string[]) {
  const { data: f } = await admin.from("plan_features").select("free_limit, plus_limit").eq("key", "ikhtiar_remind").maybeSingle();
  const lim = (f ?? { free_limit: 1, plus_limit: null }) as { free_limit: number | null; plus_limit: number | null };
  const out = new Map<string, number | null>();
  for (const part of chunk(ids, 200)) {
    const { data } = await admin.from("profiles").select("id, plan, plan_expires_at, role").in("id", part);
    for (const p of (data ?? []) as { id: string; plan: string | null; plan_expires_at: string | null; role: string | null }[]) {
      const staff = p.role === "admin" || p.role === "super_admin";
      const plus = p.plan === "plus" && (!p.plan_expires_at || Date.parse(p.plan_expires_at) > Date.now());
      out.set(p.id, staff ? null : plus ? lim.plus_limit : lim.free_limit);
    }
  }
  return out;
}

/** Agama yang dipilih tiap anggota, supaya bacaan agama lain tidak ikut diingatkan. */
async function faithsOf(admin: SupabaseClient, ids: string[]) {
  const out = new Map<string, Faith>();
  for (const part of chunk(ids, 200)) {
    const { data } = await admin.from("ikhtiar_prefs").select("user_id, faith").in("user_id", part);
    for (const p of data ?? []) if (isFaith(p.faith)) out.set(p.user_id as string, p.faith);
  }
  return out;
}

/** Bacaan sendiri yang dipakai baris-baris ini, beserta agama saat ditulis (SQL 142). */
async function ownOf(admin: SupabaseClient, rows: { set_key: string }[]) {
  const out = new Map<string, { title: string; faith?: string }>();
  for (const part of chunk(rows.filter((r) => r.set_key.startsWith("i:")).map((r) => r.set_key.slice(2)), 200)) {
    const { data } = await admin.from("ikhtiar_items").select("*").in("id", part);
    for (const i of data ?? []) out.set(i.id as string, { title: i.title as string, faith: i.faith as string | undefined });
  }
  return out;
}
const ownFits = (f: Faith | null, key: string, own: Map<string, { faith?: string }>) => {
  const w = key.startsWith("i:") ? own.get(key.slice(2))?.faith : undefined;
  return !w || w === (f ?? "islam");
};

/** Waktu sholat. Yang sudah diingatkan lewat Tantangan sholat dilewati supaya tidak dobel. */
async function prayDue(admin: SupabaseClient, now: number): Promise<Due[]> {
  const rows = await all<{ user_id: string }>((a, b) => admin.from("ikhtiar_prefs").select("user_id").eq("pray_on", true).or("faith.is.null,faith.eq.islam").order("user_id").range(a, b));
  if (!rows?.length) return [];
  const places = await placesOf(admin, rows.map((r) => r.user_id));
  const due: Due[] = [];
  for (const { user_id: uid } of rows) {
    const p = places.get(uid);
    if (!p) continue;
    const { day, min } = localNow(p.tz, now);
    const t = prayerTimes(day, p);
    const hit = t && (Object.entries(t) as [PrayerKey, number][]).find(([, m]) => min >= m && min - m < FRESH);
    if (!hit) continue;
    const [k, m] = hit;
    due.push({ uid, day, k: `sholat:${k}`, msg: { title: `🕌 Waktu ${SLOT_NAME[k]}, ${clock(m)}`, body: PRAY[(Math.floor(now / 86_400_000) + m) % PRAY.length], url: `/amalan?sholat=${k}`, tag: "sholat", ttl: 2 * 3600, urgent: true } });
  }
  if (!due.length) return [];
  // Dilewati hanya bila Tantangan sholat BENAR-BENAR sudah mengingatkan waktu ini (dikirim lebih dulu di putaran yang sama),
  // atau sholatnya sudah dicentang. Dulu cukup karena tantangannya ada, padahal tantangan yang lama tidak diisi
  // hanya mengingatkan Maghrib, sehingga waktu lain tidak pernah diingatkan (Ridha, 26 Des 2026).
  const owner = new Map<string, string>();
  for (const part of chunk(due.map((d) => d.uid), 200)) {
    const { data } = await admin.from("challenges").select("id, user_id").eq("status", "active").in("tpl", ["sholat5", "jamaah"]).in("user_id", part);
    for (const c of data ?? []) owner.set(c.id as string, c.user_id as string);
  }
  const already = new Set<string>();
  const days = [...new Set([...due.map((d) => d.day), todayJakarta()])];
  for (const part of chunk([...owner.keys()], 100)) {
    const [r, l] = await Promise.all([
      admin.from("challenge_reminded").select("challenge_id, k").in("challenge_id", part).in("log_date", days).limit(1000),
      admin.from("challenge_logs").select("challenge_id, slots").in("challenge_id", part).in("log_date", days).limit(1000),
    ]);
    for (const x of r.data ?? []) already.add(`${owner.get(x.challenge_id as string)}|sholat:${x.k}`);
    for (const x of l.data ?? []) for (const k of (x.slots ?? []) as string[]) already.add(`${owner.get(x.challenge_id as string)}|sholat:${k}`);
  }
  return due.filter((d) => !already.has(`${d.uid}|${d.k}`));
}

type QRow = { user_id: string; stop_s: number | null; stop_a: number | null; last_s: number | null; last_a: number | null; paused_until: string | null };
/** Tempat berhenti membaca Al-Qur'an (SQL 145). */
async function quranOf(admin: SupabaseClient, ids: string[]) {
  const out = new Map<string, QRow>();
  for (const part of chunk(ids, 200)) {
    const { data } = await admin.from("quran_state").select("user_id, stop_s, stop_a, last_s, last_a, paused_until").in("user_id", part);
    for (const x of (data ?? []) as QRow[]) out.set(x.user_id, x);
  }
  return out;
}
async function quranOpenAll(admin: SupabaseClient) {
  const { data } = await admin.from("app_settings").select("value").eq("key", "quran_enabled").maybeSingle();
  return quranOn({ quran_enabled: data?.value });
}

/** Doa, dzikir, afirmasi pada jam pilihan sendiri. Diam bila hari itu sudah selesai. */
async function timesDue(admin: SupabaseClient, now: number): Promise<Due[]> {
  const rows = await all<Rem>((a, b) => admin.from("ikhtiar_reminders").select("id, user_id, set_key, title, times, created_at").eq("enabled", true).order("id").range(a, b));
  if (!rows?.length) return [];
  const users = [...new Set(rows.map((r) => r.user_id))];
  const [places, limits, faiths, own] = await Promise.all([placesOf(admin, users), limitsOf(admin, users), faithsOf(admin, users), ownOf(admin, rows)]);
  const pembaca = [...new Set(rows.filter((r) => r.set_key === "quran").map((r) => r.user_id))];
  const [quran, quranAktif] = await Promise.all([quranOf(admin, pembaca), pembaca.length ? quranOpenAll(admin) : false]);
  const due: (Due & { set_key: string; besok?: boolean })[] = [];
  for (const uid of users) {
    const { day, min } = localNow(places.get(uid)?.tz ?? WIB, now);
    const max = limits.has(uid) ? limits.get(uid)! : 1;
    const f = faiths.get(uid) ?? null;
    // Disaring dulu baru dibatasi: pengingat agama lain yang sedang diam tidak menghabiskan jatah.
    const mine = rows.filter((r) => r.user_id === uid && inFaith(f, r.set_key) && ownFits(f, r.set_key, own)).sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(0, max ?? undefined);
    for (const r of mine) {
      const t = (max === null ? r.times : r.times.slice(0, 1)).find((x) => {
        const at = Number(x.slice(0, 2)) * 60 + Number(x.slice(3));
        return min >= at && min - at < FRESH;
      });
      if (!t) continue;
      if (r.set_key === "quran") {
        const st = quran.get(uid);
        // Disembunyikan admin, atau sedang jeda (berhalangan): diam.
        if (!quranAktif || (st?.paused_until && st.paused_until >= day)) continue;
        const at = st?.stop_s ? namaAyat(st.stop_s, st.stop_a!) : st?.last_s ? namaAyat(st.last_s, st.last_a!) : null;
        due.push({ uid, day, set_key: r.set_key, k: `r:${r.id}:${t}`, msg: { title: "📖 Waktunya membaca Al-Qur'an", body: at ? `Lanjut dari ${at}. Satu halaman saja, sekitar 3 menit.` : "Mulai satu halaman saja, sekitar 3 menit.", url: "/quran", tag: `ikhtiar-${r.id}`, ttl: 2 * 3600 } });
        continue;
      }
      if (r.set_key.startsWith("a:")) {
        const d = deedOf(r.set_key);
        if (!d) continue;
        // Puasa yang diingatkan siang sampai malam = persiapan untuk keesokan harinya.
        const besok = !!d.puasa && Number(t.slice(0, 2)) >= 12;
        if (!onDay(d, besok ? new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : day)) continue;
        due.push({ uid, day, set_key: r.set_key, besok, k: `r:${r.id}:${t}`, msg: { title: `${d.emoji} ${besok ? `Besok: ${d.name}` : d.name}`, body: besok ? "Niat malam ini dan siapkan sahurnya." : `${d.short}. ${d.when}`, url: "/amalan?tab=amalanku", tag: `ikhtiar-${r.id}`, ttl: 2 * 3600 } });
        continue;
      }
      const af = r.set_key === "afirmasi";
      const key = r.set_key.slice(2);
      const when = af ? null : (r.set_key.startsWith("c:") ? chainOf(key)?.sub : readingOf(key)?.when);
      // Penghitung terkunci untuk paket Gratis: dibuka bagian bacaannya saja.
      const url = af ? "/amalan?tab=main" : max !== null && !isFreeSet(r.set_key) && r.set_key.startsWith("r:") ? `/amalan?baca=${key}` : `/amalan?buka=${encodeURIComponent(r.set_key)}`;
      due.push({ uid, day, set_key: r.set_key, k: `r:${r.id}:${t}`, msg: { title: `${WORDS[f ?? "islam"].icon} ${r.title}`, body: when || SOFT[(Math.floor(now / 86_400_000) + min) % SOFT.length], url, tag: `ikhtiar-${r.id}`, ttl: 2 * 3600 } });
    }
  }
  if (!due.length) return [];
  const done = new Set<string>();
  const today = todayJakarta();
  for (const part of chunk([...new Set(due.map((d) => d.uid))], 200)) {
    const [s, a, q] = await Promise.all([
      admin.from("ikhtiar_sessions").select("user_id, set_key").eq("status", "done").eq("day", today).in("user_id", part).limit(1000),
      admin.from("amalan_logs").select("user_id").eq("kind", "afirmasi").eq("day", today).in("user_id", part).limit(1000),
      admin.from("quran_sessions").select("user_id").eq("day", today).in("user_id", part).limit(1000),
    ]);
    for (const x of s.data ?? []) done.add(`${x.user_id}|${x.set_key}`);
    for (const x of a.data ?? []) done.add(`${x.user_id}|afirmasi`);
    for (const x of q.data ?? []) done.add(`${x.user_id}|quran`);
  }
  // Amalan perbuatan: diam bila hari ini sudah dicentang, atau Tantangan yang sama sudah punya pengingat sendiri.
  const amal = [...new Set(due.filter((d) => d.set_key.startsWith("a:")).map((d) => d.uid))];
  for (const part of chunk(amal, 100)) {
    const [l, c] = await Promise.all([
      admin.from("ikhtiar_amalan_logs").select("user_id, slots, ikhtiar_amalan(set_key)").eq("day", today).in("user_id", part).limit(1000),
      admin.from("challenges").select("id, user_id, tpl, remind").eq("status", "active").not("tpl", "is", null).in("user_id", part).limit(1000),
    ]);
    for (const x of (l.data ?? []) as unknown as { user_id: string; slots: string[]; ikhtiar_amalan: { set_key: string } | null }[]) {
      const key = x.ikhtiar_amalan?.set_key;
      const p = key ? deedOf(key)?.parts : undefined;
      if (key && (!p || p.every((y) => x.slots.includes(y.k)))) done.add(`${x.user_id}|${key}`);
    }
    for (const d of due) {
      const tpl = d.set_key.startsWith("a:") ? deedOf(d.set_key)?.tpl : undefined;
      if (tpl && (c.data ?? []).some((x) => x.user_id === d.uid && sameTpl(tpl, x.tpl as string) && (x.remind as { on?: boolean } | null)?.on)) d.k = "";
      if (d.set_key === "a:tilawah" && done.has(`${d.uid}|quran`)) d.k = "";
    }
  }
  return due.filter((d) => d.k && (d.besok || !done.has(`${d.uid}|${d.set_key}`)));
}

/** Hitungan yang dijeda. Sekali sehari per orang, paling lama 3 hari, hanya jam 08.00 sampai 21.00. */
async function pausedDue(admin: SupabaseClient, now: number): Promise<Due[]> {
  const iso = (ms: number) => new Date(now - ms).toISOString();
  const H = 3600_000;
  const rows = await all<Session & { user_id: string }>((a, b) => admin.from("ikhtiar_sessions").select("id, user_id, set_key, slot, day, steps, status, updated_at").eq("status", "open").lt("updated_at", iso(H / 2)).gt("updated_at", iso(72 * H)).order("updated_at", { ascending: false }).range(a, b));
  if (!rows?.length) return [];
  const users = [...new Set(rows.map((r) => r.user_id))];
  const [places, faiths] = await Promise.all([placesOf(admin, users), faithsOf(admin, users)]);
  const own = await ownOf(admin, rows);
  // Harinya sudah ditutup (SQL 176): sisa hitungan diingatkan lagi besok. Jam yang dipilih sendiri dan waktu sholat tetap jalan.
  const shut = await closedToday(admin, users);
  const seen = new Set<string>();
  const due: Due[] = [];
  for (const s of rows) {
    if (seen.has(s.user_id) || shut.has(s.user_id) || !inFaith(faiths.get(s.user_id) ?? null, s.set_key) || !ownFits(faiths.get(s.user_id) ?? null, s.set_key, own)) continue;
    const { day, min } = localNow(places.get(s.user_id)?.tz ?? WIB, now);
    if (min < 8 * 60 || min >= 21 * 60) continue;
    // Dzikir sesudah sholat hanya diingatkan di hari yang sama. Bacaan lain setelah 2 jam.
    if (s.slot ? s.day !== day : Date.parse(s.updated_at) > now - 2 * H) continue;
    const [c, n] = [sum(s.steps, "c"), sum(s.steps, "n")];
    const key = s.set_key.slice(2);
    const r = readingOf(key);
    const title = s.set_key.startsWith("c:") ? chainOf(key)?.title : s.set_key.startsWith("i:") ? own.get(key)?.title : r && (r.name ?? r.latin);
    if (!title || !c || c >= n) continue;
    seen.add(s.user_id);
    const url = s.slot ? `/amalan?sholat=${s.slot}` : `/amalan?buka=${encodeURIComponent(s.set_key)}`;
    due.push({ uid: s.user_id, day, k: "lanjut", msg: { title: `⏳ Sisa ${rib(n - c)} lagi`, body: `${title.slice(0, 60)}: sudah ${rib(c)} dari ${rib(n)}. Yuk dituntaskan, hitungannya masih tersimpan.`, url, tag: "ikhtiar-lanjut", ttl: 4 * 3600 } });
  }
  return due;
}

/**
 * Pengingat Ikhtiar Langit, dipanggil tiap 5 menit (api/cron/acara). Dicatat dulu di ikhtiar_sent baru dikirim,
 * jadi tidak pernah dobel. Isi notifikasi tidak menyebut agama anggota di tempat lain selain HP-nya sendiri.
 */
export async function sendIkhtiarReminders(admin: SupabaseClient, now = Date.now()): Promise<number> {
  const due = (await Promise.all([prayDue(admin, now), timesDue(admin, now), pausedDue(admin, now)])).flat();
  if (!due.length) return 0;
  const users = [...new Set(due.map((d) => d.uid))];
  const subs = new Map<string, Sub[]>();
  const sent = new Set<string>();
  const from = new Date(now - 2 * 86_400_000).toISOString().slice(0, 10);
  await Promise.all(
    chunk(users, 200).map(async (ids) => {
      const [s, k] = await Promise.all([
        admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", ids),
        admin.from("ikhtiar_sent").select("user_id, day, k").gte("day", from).in("user_id", ids).limit(5000),
      ]);
      for (const x of (s.data ?? []) as Sub[]) subs.set(x.user_id, [...(subs.get(x.user_id) ?? []), x]);
      for (const x of k.data ?? []) sent.add(`${x.user_id}|${x.day}|${x.k}`);
    }),
  );
  const fresh = due.filter((d) => subs.has(d.uid) && !sent.has(`${d.uid}|${d.day}|${d.k}`));
  let pushed = 0;
  const started = Date.now();
  for (const part of chunk(fresh, 25)) {
    if (Date.now() - started > 15_000) break;
    const { data, error } = await admin
      .from("ikhtiar_sent")
      .upsert(part.map((d) => ({ user_id: d.uid, day: d.day, k: d.k })), { onConflict: "user_id,day,k", ignoreDuplicates: true })
      .select("user_id, k");
    if (error) return pushed;
    const ok = new Set((data ?? []).map((x) => `${x.user_id}|${x.k}`));
    const n = await Promise.all(part.filter((d) => ok.has(`${d.uid}|${d.k}`)).map((d) => sendPushToSubs(admin, subs.get(d.uid)!, d.msg).catch(() => 0)));
    pushed += n.reduce((a, b) => a + b, 0);
  }
  await admin.from("ikhtiar_sent").delete().lt("day", todayJakarta(-5));
  // Terlihat di catatan server bila ada yang jatuh tempo tapi tidak ada HP yang menerima.
  if (fresh.length && !pushed) console.warn("pengingat ikhtiar: jatuh tempo", fresh.length, "terkirim 0");
  return pushed;
}
