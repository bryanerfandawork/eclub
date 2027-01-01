import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToSubs } from "@/lib/push";
import { syncCalendar } from "@/lib/calendar";
import { remindBase, timeRange, type Agenda } from "@/lib/agenda-shared";
import { sendMorningBriefs } from "@/lib/wa-morning";
import { sendChallengeReminders } from "@/lib/challenge-remind";
import { sendDreamReminders } from "@/lib/dream-remind";
import { sendIkhtiarReminders } from "@/lib/ikhtiar-remind";
import { flushBizOutbox } from "@/lib/biz-outbox";
import { sendReminders } from "@/lib/reminder-send";
import { sendSessionReminders } from "@/lib/session-remind";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Di bawah 5 menit, supaya dua putaran tidak bertumpuk.
export const maxDuration = 240;

const MIN = 60_000;

/** "30 menit lagi", "1 jam lagi", "besok". */
function leftText(ms: number) {
  const m = Math.round(ms / MIN);
  if (m <= 1) return "sekarang";
  if (m < 60) return `${m} menit lagi`;
  if (m < 20 * 60) return `${Math.round(m / 60)} jam lagi`;
  return "besok";
}

/**
 * Dipanggil tiap 5 menit oleh jadwal di database (SQL 042, pg_cron) — boleh juga dengan CRON_SECRET.
 * 1. Kirim pengingat acara (push) ke pembuat + tamu yang tidak menolak. Tiap pengingat hanya sekali.
 *    Bila beberapa pengingat sudah lewat bersamaan (mis. acara baru dibuat), yang dikirim cukup satu.
 * 2. Semua pengingat lain yang jamnya harus pas (tantangan, mimpi, ikhtiar, mentoring, event, shift, pengingat, Bisnisku).
 * 3. Ambil ulang Google Calendar (alamat iCal) member Plus, tiap orang paling sering sekali per jam.
 */
export async function GET(request: Request) {
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ ok: false, error: "not configured" }, { status: 500 });
  const secret = process.env.CRON_SECRET;
  const bearer = !!secret && request.headers.get("authorization") === `Bearer ${secret}`;
  if (!bearer) {
    const token = request.headers.get("x-cron-token") ?? "";
    const { data } = await admin.from("push_secrets").select("value").eq("key", "cron_token").maybeSingle();
    if (!data?.value || token !== data.value) return NextResponse.json({ ok: false }, { status: 401 });
  }

  const now = Date.now();
  // Pengingat Tantangan & waktu sholat (SQL 117). Paling dulu, karena jamnya harus pas.
  let challenges = 0;
  try {
    challenges = await sendChallengeReminders(admin);
  } catch (e) {
    console.error("pengingat tantangan", e);
  }
  // Langkah mimpi pada waktu luang pilihan member (SQL 177).
  let mimpi = 0;
  try {
    mimpi = await sendDreamReminders(admin);
  } catch (e) {
    console.error("pengingat mimpi", e);
  }
  // Ikhtiar Langit (SQL 141): waktu sholat, jam bacaan pilihan sendiri, dan hitungan yang belum selesai.
  let ikhtiar = 0;
  try {
    ikhtiar = await sendIkhtiarReminders(admin);
  } catch (e) {
    console.error("pengingat ikhtiar", e);
  }

  // Mentoring dan event EClub yang mulai sekitar 1 jam lagi.
  let sessions = 0;
  try {
    sessions = await sendSessionReminders(admin);
  } catch (e) {
    console.error("pengingat sesi", e);
  }

  // Acara yang mulai antara 20 menit lalu s.d. 8 hari lagi (pengingat terjauh = 1 minggu; acara sepanjang hari +7 jam).
  const { data: rows, error } = await admin
    .from("agenda")
    .select("id, owner_id, title, location, starts_at, ends_at, all_day, remind")
    .gte("starts_at", new Date(now - 20 * MIN - 7 * 3600_000).toISOString())
    .lte("starts_at", new Date(now + 8 * 86_400_000).toISOString())
    .limit(3000);
  // Gagal membaca acara tidak boleh menghentikan pengingat lain di bawah.
  if (error) console.error("pengingat acara", error.message);

  type R = Pick<Agenda, "id" | "owner_id" | "title" | "location" | "starts_at" | "ends_at" | "all_day" | "remind">;
  const due: { a: R; m: number }[] = [];
  for (const a of (rows ?? []) as R[]) {
    const base = remindBase(a);
    // Pengingat yang waktunya sudah tiba, acaranya belum dimulai (atau "saat mulai" maks. 15 menit lalu).
    const ready = (a.remind ?? []).filter((m) => base - m * MIN <= now && (m === 0 ? base > now - 15 * MIN : base > now)).sort((x, y) => x - y);
    if (ready.length) due.push({ a, m: ready[0] });
  }
  let pushed = 0;
  if (due.length) {
    const { data: sent } = await admin.from("agenda_reminded").select("agenda_id, minutes, starts_at").in("agenda_id", due.map((d) => d.a.id));
    const done = new Set(((sent ?? []) as { agenda_id: string; minutes: number; starts_at: string }[]).map((s) => `${s.agenda_id}|${s.minutes}|${Date.parse(s.starts_at)}`));
    // Sudah dikirim pengingat yang lebih dekat? Jangan kirim yang lebih jauh.
    const sentMin = new Map<string, number>();
    for (const s of (sent ?? []) as { agenda_id: string; minutes: number; starts_at: string }[]) sentMin.set(`${s.agenda_id}|${Date.parse(s.starts_at)}`, Math.min(sentMin.get(`${s.agenda_id}|${Date.parse(s.starts_at)}`) ?? 1e9, s.minutes));
    const todo = due.filter(({ a, m }) => !done.has(`${a.id}|${m}|${Date.parse(a.starts_at)}`) && (sentMin.get(`${a.id}|${Date.parse(a.starts_at)}`) ?? 1e9) > m);
    if (todo.length) {
      // Tandai dulu (supaya tidak dobel bila dua panggilan bersamaan), baru kirim.
      const { data: claimed } = await admin
        .from("agenda_reminded")
        .upsert(todo.map(({ a, m }) => ({ agenda_id: a.id, minutes: m, starts_at: a.starts_at })), { onConflict: "agenda_id,minutes,starts_at", ignoreDuplicates: true })
        .select("agenda_id");
      const ok = new Set((claimed ?? []).map((c) => c.agenda_id as string));
      const list = todo.filter(({ a }) => ok.has(a.id));
      const { data: guests } = list.length ? await admin.from("agenda_guests").select("agenda_id, user_id, status").in("agenda_id", list.map((d) => d.a.id)).neq("status", "declined") : { data: [] };
      const people = new Map<string, string[]>();
      for (const { a } of list) people.set(a.id, [a.owner_id]);
      for (const g of (guests ?? []) as { agenda_id: string; user_id: string }[]) people.get(g.agenda_id)?.push(g.user_id);
      const users = [...new Set([...people.values()].flat())];
      const subs: { id: string; user_id: string; endpoint: string; p256dh: string; auth: string }[] = [];
      for (let i = 0; i < users.length; i += 300) {
        const { data } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", users.slice(i, i + 300));
        subs.push(...((data ?? []) as typeof subs));
      }
      for (const { a } of list) {
        const ids = new Set(people.get(a.id));
        const mine = subs.filter((s) => ids.has(s.user_id));
        if (!mine.length) continue;
        const left = remindBase(a) - now;
        const title = left <= MIN ? `⏰ Dimulai sekarang: ${a.title}` : `⏰ ${a.title} · ${leftText(left)}`;
        const body = [timeRange(a), a.location].filter(Boolean).join(" · ");
        pushed += await sendPushToSubs(admin, mine, { title, body, url: `/tim/acara/${a.id}`, tag: `acara-${a.id}` }).catch(() => 0);
      }
    }
  }

  // Timer kerja lupa dimatikan (SQL 097): ingatkan yang mengerjakan lewat lonceng + HP.
  let timers = 0;
  try {
    const { data: lupa } = await admin.rpc("ws_time_alert_due");
    const list = (lupa ?? []) as { user_id: string; task_id: string; workspace_id: string; title: string; ws_name: string; hours: number }[];
    if (list.length) {
      const rows = list.map((r) => ({
        user_id: r.user_id,
        title: `⏱️ Timer masih berjalan ${r.hours} jam`,
        body: `"${r.title}" (${r.ws_name}). Sudah selesai kerja? Buka lalu tekan Jeda atau Stop kerja, supaya jam kerja Anda tercatat benar.`.slice(0, 300),
        url: `/tim/${r.workspace_id}/tugas/${r.task_id}#waktu`,
      }));
      await admin.from("notifications").insert(rows);
      const { data: subs } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", [...new Set(list.map((r) => r.user_id))]);
      for (const r of rows) {
        const mine = (subs ?? []).filter((s) => s.user_id === r.user_id);
        if (mine.length) timers += await sendPushToSubs(admin, mine, { title: r.title, body: r.body, url: r.url, tag: `timer-${r.url}` }).catch(() => 0);
      }
    }
  } catch (e) {
    console.error("timer lupa", e);
  }
  // Menu Pengingat (SQL 118): paling banyak sekali sehari per pengingat, mulai jam yang dipilih.
  let reminders = 0;
  try {
    reminders = await sendReminders(admin);
  } catch (e) {
    console.error("pengingat berulang", e);
  }
  // Ringkasan pagi Asisten WhatsApp: dicicil tiap 5 menit pada jam pagi, sedikit demi sedikit (aman dari batas waktu & limit WA).
  let briefs = 0;
  try {
    briefs = await sendMorningBriefs(admin);
  } catch (e) {
    console.error("wa pagi", e);
  }
  // Shift tim (SQL 135): pengingat mulai/selesai, terlambat, dan tutup otomatis. Pesannya dikirim lewat antrean Bisnisku di bawah.
  let shifts = 0;
  try {
    const { data } = await admin.rpc("shop_shift_tick");
    shifts = Number(data ?? 0);
    // Permintaan ubah / batal transaksi yang belum di-ACC (SQL 136): diingatkan 2 jam, 1 hari, 3 hari.
    await admin.rpc("shop_request_tick");
  } catch (e) {
    console.error("shift", e);
  }
  // Pemberitahuan Bisnisku (SQL 107): stok menipis, produksi, pengingat tenggat → HP/WhatsApp/email.
  let biz = 0;
  try {
    biz = await flushBizOutbox(admin);
  } catch (e) {
    console.error("biz outbox", e);
  }
  // Paling akhir, karena menunggu server kalender luar: pengingat di atas tidak ikut tertahan.
  // Impor kalender (Plus/staf), maks. 10 orang per panggilan, tiap orang paling sering 1 jam sekali.
  let synced = 0;
  const calStart = Date.now();
  const { data: links } = await admin
    .from("calendar_links")
    .select("user_id, import_url, last_import_at")
    .not("import_url", "is", null)
    .or(`last_import_at.is.null,last_import_at.lt.${new Date(now - 60 * MIN).toISOString()}`)
    .order("last_import_at", { ascending: true, nullsFirst: true })
    .limit(10);
  if (links?.length) {
    const { data: profs } = await admin.from("profiles").select("id, plan, plan_expires_at, role").in("id", links.map((l) => l.user_id));
    const { data: feat } = await admin.from("plan_features").select("free_limit").eq("key", "calendar_sync").maybeSingle();
    const freeOk = (feat?.free_limit ?? 0) !== 0;
    for (const l of links as { user_id: string; import_url: string }[]) {
      const p = (profs ?? []).find((x) => x.id === l.user_id);
      const plus = (p?.plan === "plus" && (!p.plan_expires_at || Date.parse(p.plan_expires_at) > now)) || p?.role === "admin" || p?.role === "super_admin";
      if (!plus && !freeOk) {
        await admin.from("calendar_links").update({ last_import_at: new Date().toISOString(), last_error: "Paket Plus berakhir: impor kalender berhenti sementara." }).eq("user_id", l.user_id);
        continue;
      }
      if (Date.now() - calStart > 40_000) break;
      if ((await syncCalendar(admin, l.user_id, l.import_url)).ok) synced++;
    }
  }
  return NextResponse.json({ ok: true, due: due.length, pushed, synced, briefs, timers, biz, shifts, challenges, mimpi, ikhtiar, reminders, sessions });
}
