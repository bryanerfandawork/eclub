import { panggil, sapa } from "@/lib/greet";
import { sendFollowupReminders } from "@/lib/followup-server";
import { sendUnfinishedReminders } from "@/lib/unfinished-server";
import { sendNoticeReminders } from "@/lib/notice-server";
import { sendWaGroupReminders } from "@/lib/wa-group-server";
import { sendMoneyReminders } from "@/lib/ws-money-remind";
import { payAutoFor } from "@/lib/payments/mutasiku";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendWa, waConfigured } from "@/lib/whatsapp";
import { todayJakarta } from "@/lib/format";
import { motivationOfDay } from "@/lib/motivation";
import { sendPushToSubs, splitAway, subsFor } from "@/lib/push";
import { sendDebtReminders } from "@/lib/debt-reminders";
import { sendLeaderWeekly } from "@/lib/team-weekly";
import { sendScheduledReports } from "@/lib/team-report-cron";
import { runProofRetention } from "@/lib/proof-retention";
import { splitMembers, taskUrl } from "@/lib/team-notify";
import { endEvents, subMessage, wibDays } from "@/lib/sub";
import { notifyMember } from "@/lib/member-notify";
import { runSubReminders } from "@/lib/sub-server";
import { retentionMonthsOf } from "@/lib/backup-auto";
import { couponInfo } from "@/lib/plans";
import { pageAll } from "@/lib/page-all";

export const runtime = "nodejs";
export const maxDuration = 300;

let MAX_PER_RUN = 40; // diatur admin lewat app_settings.wa_daily_max (maks 70)
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";

/** Dipanggil Vercel Cron setiap pagi (07.00 WIB): notifikasi HP (penyemangat & pengumuman), lalu WA transaksi (pesanan, ulang tahun, perpanjangan, jadwal). */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ ok: false, error: "not configured" }, { status: 500 });

  const startedAt = Date.now();
  const today = todayJakarta();
  // Tugas Rutin (SQL 054): cadangan bila jadwal pg_cron 00.01 WIB belum aktif. Error = SQL belum jalan, abaikan.
  await admin.rpc("ws_repeat_run", { p_ws: null }).then(
    () => undefined,
    () => undefined,
  );
  // Tugas rutin belum lengkap / terlewat (SQL 077): lonceng sudah diisi database tadi malam, kirim juga ke HP.
  {
    const since = new Date(`${today}T00:00:00+07:00`).toISOString();
    const { data: notes } = await admin.from("notifications").select("user_id, title, body, url").gte("created_at", since).or('title.ilike."*rutin belum lengkap*",title.ilike."*rutin terlewat*",title.ilike."*lengkapi tugas rutin*"').limit(500);
    const rows = (notes ?? []) as { user_id: string; title: string; body: string | null; url: string | null }[];
    if (rows.length) {
      const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth, user_id").in("user_id", [...new Set(rows.map((r) => r.user_id))]);
      for (const r of rows.slice(0, 200)) {
        const mine = (subs ?? []).filter((x) => x.user_id === r.user_id);
        if (mine.length) await sendPushToSubs(admin, mine, { title: r.title, body: (r.body ?? "").slice(0, 180), url: r.url ?? "/today", tag: `rutin-${r.user_id}-${r.title.slice(0, 12)}` }).catch(() => 0);
      }
    }
  }
  // Pengingat berjenjang Bisnisku (SQL 107): tenggat produksi H-3/H-1/hari H, stok masih menipis. Dikirim lewat biz_outbox.
  await admin.rpc("biz_daily_reminders").then(() => null, () => null);
  const { data: cfg } = await admin.from("app_settings").select("key, value").in("key", ["wa_daily_max", "renewal_days", "birthday_promo", "push_morning", "push_morning_title", "birthday_discount", "coupon_discount", "plus_price_yearly"]);
  const setting = (k: string) => (cfg ?? []).find((c) => c.key === k)?.value as unknown;

  // Notifikasi HP: pengumuman terjadwal untuk hari ini, lalu penyemangat pagi (kecuali diganti pengumuman).
  let pushed = 0;
  try {
    const { data: due } = await admin.from("push_broadcasts").select("*").eq("status", "scheduled").lte("send_on", today);
    let replaced = false;
    for (const b of due ?? []) {
      const n = await sendPushToSubs(admin, await subsFor(admin, b.audience, b.regency, b.province), { title: b.title, body: b.body, url: b.url, tag: "broadcast" });
      await admin.from("push_broadcasts").update({ status: "sent", sent_count: n, sent_at: new Date().toISOString() }).eq("id", b.id);
      pushed += n;
      if (b.replace_morning && b.audience === "all" && !b.regency && !b.province) replaced = true;
    }
    const morningOn = setting("push_morning") !== false && setting("push_morning") !== "false";
    if (morningOn && !replaced) {
      const title = String(setting("push_morning_title") ?? "") || "Selamat pagi dari EClub ☀️";
      const { active, away } = await splitAway(admin, await subsFor(admin, "all"));
      pushed += await sendPushToSubs(admin, active, { title, body: motivationOfDay(today), url: "/today", tag: "morning" });
      // Lebih dari 14 hari tidak membuka EClub: cukup seminggu sekali (Senin), berisi ajakan kembali (28 Des 2026).
      if (new Date(`${today}T00:00:00Z`).getUTCDay() === 1)
        pushed += await sendPushToSubs(admin, away, { title: "Mulai lagi pelan-pelan, yuk 🌱", body: "Catatan dan mimpimu masih tersimpan. Buka EClub 1 menit saja hari ini.", url: "/today", tag: "morning" });
    }
  } catch (e) {
    console.error("push cron", e);
  }
  // Tagihan & piutang jatuh tempo hari ini (SQL 037).
  try {
    pushed += (await sendDebtReminders(admin, [0])).pushed;
  } catch (e) {
    console.error("debt push", e);
  }
  // Utang & piutang usaha serta gajian: hari ini, lalu 1, 3, dan 7 hari setelah lewat (SQL 132).
  const { error: bookErr } = await admin.rpc("fin_book_debt_reminders", { p_offsets: [0, -1, -3, -7] });
  if (bookErr) console.error("book debt reminders", bookErr.message);
  // Tanggal 1: pengingat isi hasil bulan lalu untuk yang punya penghasilan tidak tetap (rata-rata tetap segar).
  if (today.endsWith("-01")) {
    try {
      const { data: rows } = await admin.from("income_profiles").select("user_id").contains("sources", [{ irregular: true }]);
      const ids = [...new Set((rows ?? []).map((r) => r.user_id as string))];
      for (let i = 0; i < ids.length; i += 200) {
        const { data: subs } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", ids.slice(i, i + 200));
        if (subs?.length) pushed += await sendPushToSubs(admin, subs, { title: "Bulan baru, isi hasil bulan lalu 📅", body: "Berapa hasil kerja lepas Anda bulan lalu? Isi 1 menit supaya hitungan tabungan mimpi tetap akurat.", url: "/income#kondisi", tag: "income-month" });
      }
    } catch (e) {
      console.error("income month push", e);
    }
    // Member yang sudah menyelesaikan setup awal (ritme_ack): ajakan bulanan memperbarui kondisi & rencana.
    // Yang berpenghasilan tidak tetap sudah mendapat pengingat di atas, jadi tidak dikirimi dua kali.
    try {
      const [{ rows: done }, { rows: irr }] = await Promise.all([
        pageAll<{ user_id: string }>((a, b) => admin.from("assessment_results").select("user_id").eq("assessment_key", "ritme_ack").order("id").range(a, b)),
        pageAll<{ user_id: string }>((a, b) => admin.from("income_profiles").select("user_id").contains("sources", [{ irregular: true }]).order("user_id").range(a, b)),
      ]);
      const skip = new Set(irr.map((r) => r.user_id));
      const ids = [...new Set(done.map((r) => r.user_id))].filter((id) => !skip.has(id));
      for (let i = 0; i < ids.length; i += 200) {
        const { data: subs } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", ids.slice(i, i + 200));
        if (subs?.length) pushed += await sendPushToSubs(admin, subs, { title: "Bulan baru, cek arah lagi 🧭", body: "Ada yang berubah bulan lalu? Perbarui penghasilan, pengeluaran, dan rencana Anda. 2 menit saja.", url: "/journey#perbarui", tag: "journey-month" });
      }
    } catch (e) {
      console.error("journey month push", e);
    }
  }
  // Poin checklist yang deadline-nya hari ini (SQL 028/064): kabari orang yang di-CC (lonceng + HP).
  try {
    type Due = { assignee_id: string; title: string; task_id: string; workspace_id: string; outcome?: string | null; ws_tasks: { status: string; archived?: boolean } | null };
    const { rows: due } = await pageAll<Due>((a, b) => admin.from("ws_task_items").select("*, ws_tasks(status, archived)").eq("plan_date", today).eq("done", false).not("assignee_id", "is", null).order("id").range(a, b));
    const byUser = new Map<string, Due[]>();
    for (const d of due) if (d.ws_tasks?.status === "open" && !d.ws_tasks.archived && !d.outcome) byUser.set(d.assignee_id, [...(byUser.get(d.assignee_id) ?? []), d]);
    if (byUser.size) {
      const rows = [...byUser].map(([user_id, l]) => ({
        user_id,
        title: `⏰ ${l.length} poin checklist deadline hari ini`,
        body: l.slice(0, 3).map((x) => x.title).join(", ") + (l.length > 3 ? ` +${l.length - 3} lagi` : ""),
        url: l.length === 1 ? `/tim/${l[0].workspace_id}/tugas/${l[0].task_id}#checklist` : "/today",
      }));
      await admin.from("notifications").insert(rows);
      const ids = rows.map((r) => r.user_id);
      for (let i = 0; i < ids.length; i += 200) {
        const { data: subs } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", ids.slice(i, i + 200));
        for (const r of rows.slice(i, i + 200)) {
          const mine = (subs ?? []).filter((x) => x.user_id === r.user_id);
          if (mine.length) pushed += await sendPushToSubs(admin, mine, { title: r.title, body: r.body, url: r.url, tag: "poin-deadline" });
        }
      }
    }
  } catch (e) {
    console.error("checklist deadline push", e);
  }
  // Tindak lanjut dari laporan tugas (SQL 120): besok, hari ini, telat, atau tanpa deadline tiap 7 hari.
  try {
    await sendFollowupReminders(admin, today);
  } catch (e) {
    console.error("tindak lanjut", e);
  }
  // Laporan belum selesai yang belum diputuskan atasan (SQL 124): hari ke-1 dan ke-3.
  try {
    await sendUnfinishedReminders(admin);
  } catch (e) {
    console.error("lapor belum selesai", e);
  }
  // Pengumuman Penting yang belum dibaca (SQL 123): hari ke-1 dan ke-3.
  try {
    await sendNoticeReminders(admin);
  } catch (e) {
    console.error("pengumuman", e);
  }
  // Uang QRIS menunggu ACC pemegang rekening (SQL 121): diingatkan di hari ke-1, 3, dan 7.
  try {
    await sendMoneyReminders(admin, today);
  } catch (e) {
    console.error("lapor uang", e);
  }
  // ACC atasan (SQL 066): tugas yang sudah 2 hari menunggu ACC → ingatkan atasannya. Error = SQL belum jalan, abaikan.
  try {
    const { data: rem } = await admin.rpc("ws_acc_remind");
    for (const r of (Array.isArray(rem) ? rem : []) as { to: string[]; title: string; ws_name: string; id?: string; ws?: string }[]) {
      // SQL 094 menyertakan id tugas: anggota langsung ke kartu tugasnya, atasan Induk ke daftar di Hari ini.
      const { members, others } = r.id && r.ws ? await splitMembers(r.ws, r.to) : { members: [] as string[], others: r.to };
      for (const [ids, url] of [[members, r.id && r.ws ? taskUrl(r.ws, r.id) : "/today#acc"], [others, "/today#acc"]] as const) {
        if (!ids.length) continue;
        const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", ids);
        if (subs?.length) pushed += await sendPushToSubs(admin, subs, { title: `⏰ Masih menunggu ACC · ${r.ws_name}`, body: `${r.title} sudah 2 hari menunggu ACC Anda.`, url, tag: "acc-ingat" });
      }
    }
  } catch (e) {
    console.error("acc remind", e);
  }
  // Senin: ringkasan mingguan untuk pimpinan Aktivitas Induk (SQL 059). Error = SQL belum jalan, abaikan.
  if (new Date(today + "T00:00:00Z").getUTCDay() === 1) {
    try {
      pushed += (await sendLeaderWeekly(admin, today)).pushed;
    } catch (e) {
      console.error("tim weekly", e);
    }
  }
  // Laporan Aktivitas otomatis (SQL 067): Senin & tanggal 1. Error = SQL belum jalan, abaikan.
  try {
    pushed += await sendScheduledReports(admin, today);
  } catch (e) {
    console.error("laporan aktivitas", e);
  }
  // Bukti di Drive EClub (SQL 080): pengingat sebelum dihapus + hapus yang sudah lewat waktunya.
  try {
    pushed += (await runProofRetention(admin)).reminded;
  } catch (e) {
    console.error("bukti drive", e);
  }
  const renewalDays = String(setting("renewal_days") ?? "7,3,1").split(/[,\s]+/).map(Number).filter((n) => n > 0 && n <= 30);
  // Langganan yang akan / baru berakhir: lonceng, HP, dan email. Teksnya sama dengan WhatsApp di bawah (lib/sub.ts).
  const { data: subCfg } = await admin.from("app_settings").select("key, value").in("key", ["general_coupon_code", "coupon_discount", "retention_enabled", "retention_months"]);
  const subSettings: Record<string, unknown> = Object.fromEntries((subCfg ?? []).map((r) => [r.key, r.value]));
  const { code: couponCode, pct: couponPct } = couponInfo(subSettings);
  const coupon = couponCode && couponPct > 0 ? `\n\nPakai kupon *${couponCode}* supaya hemat ${couponPct}%.` : "";
  const retentionMonths = retentionMonthsOf(subSettings);
  try {
    await runSubReminders(admin, { days: renewalDays, coupon: coupon.replace(/\s*\n+/g, " ").replace(/\*/g, ""), retentionMonths, until: startedAt + 120_000 });
  } catch (e) {
    console.error("pengingat langganan", e);
  }
  MAX_PER_RUN = Math.min(70, Math.max(1, Number(setting("wa_daily_max")) || 40));

  let sent = 0;
  // Vercel menghentikan fungsi ini di detik ke-300, jadi WhatsApp berhenti lebih dulu. Tanpa Fonnte, notifikasi HP dan lonceng tetap jalan.
  const waReady = waConfigured();
  // keep = jatah yang disisakan untuk pesan lain di bawahnya.
  const wa = (keep = 0) => waReady && sent < MAX_PER_RUN - keep && Date.now() - startedAt < 270_000;

  // Kabar mentoring dan event yang harinya sudah lewat tidak perlu menyala lagi di lonceng.
  await admin.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null).in("url", ["/mentoring", "/event"]).lt("created_at", new Date(Date.now() - 86_400_000).toISOString()).or("title.like.🗓️ Mentoring *,title.like.🎤 *").then(() => null, () => null);

  // Pengingat jadwal mentoring & event yang berlangsung dalam 24 jam ke depan (sekali saja).
  const soon = new Date(Date.now() + 24 * 3_600_000).toISOString();
  const nowIso = new Date().toISOString();
  const jamWib = (iso: string) => new Date(iso).toLocaleString("id-ID", { weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB";
  const { data: books } = await admin
    .from("mentoring_bookings")
    .select("id, user_id, mentoring_slots!inner(mentor, starts_at, meet_link)")
    .eq("status", "confirmed")
    .eq("reminded", false)
    .gt("mentoring_slots.starts_at", nowIso)
    .lt("mentoring_slots.starts_at", soon)
    .limit(30);
  for (const b of (books ?? []) as unknown as { id: string; user_id: string; mentoring_slots: { mentor: string; starts_at: string; meet_link: string | null } }[]) {
    const s = b.mentoring_slots;
    // Ditandai dulu supaya tidak dobel. Lonceng dan HP selalu, WhatsApp bila nomornya ada.
    const { data: claimed } = await admin.from("mentoring_bookings").update({ reminded: true }).eq("id", b.id).eq("reminded", false).select("id");
    if (!claimed?.length) continue;
    await notifyMember(admin, b.user_id, { key: "mentoring", ref: `${b.id}_${Date.parse(s.starts_at)}`, title: `🗓️ Mentoring ${jamWib(s.starts_at)}`, body: `Bersama ${s.mentor}. Siapkan 1 masalah utama yang ingin dibahas.`, url: "/mentoring", channels: ["bell", "push"] }).catch(() => false);
    const { data: pr } = await admin.from("profiles").select("full_name, whatsapp").eq("id", b.user_id).maybeSingle();
    if (!pr?.whatsapp || !wa()) {
      await admin.from("notification_log").insert({ user_id: b.user_id, kind: "mentoring_reminder", status: "push" });
      continue;
    }
    const ok = await sendWa(pr.whatsapp, `${sapa("Halo", pr.full_name)}, pengingat sesi mentoring dengan *${s.mentor}* ${jamWib(s.starts_at)} 🗓️\n${s.meet_link ? `Link: ${s.meet_link}` : `Detail: ${SITE}/mentoring`}\n\nSiapkan 1 masalah utama yang ingin dibahas ya.`);
    await admin.from("notification_log").insert({ user_id: b.user_id, kind: "mentoring_reminder", status: ok ? "sent" : "failed" });
    if (ok) sent++;
    await new Promise((r) => setTimeout(r, 700));
  }
  // Event EClub: pengingat H-3, H-1, dan hari H (13 Des 2026, Ridha) lewat notifikasi HP + WA ke peserta terdaftar.
  // Sekali per tahap per orang (notification_log kind event_<id>_h<n>).
  const in4 = new Date(Date.now() + 4 * 86_400_000).toISOString();
  const { data: evs } = await admin.from("events").select("id, title, starts_at, meet_link").gt("starts_at", nowIso).lt("starts_at", in4).limit(10);
  for (const e of evs ?? []) {
    const evDay = new Date(e.starts_at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    const h = Math.round((Date.parse(`${evDay}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
    if (h !== 0 && h !== 1 && h !== 3) continue;
    const when = h === 0 ? "hari ini" : h === 1 ? "besok" : "3 hari lagi";
    const kind = `event_${e.id}_h${h}`;
    const { data: regs } = await admin.from("event_registrations").select("user_id").eq("event_id", e.id).eq("status", "confirmed").limit(500);
    const ids = [...new Set((regs ?? []).map((r) => r.user_id as string))];
    if (!ids.length) continue;
    const { data: done } = await admin.from("notification_log").select("user_id").eq("kind", kind).in("user_id", ids);
    const skip = new Set((done ?? []).map((d) => d.user_id as string));
    const todo = ids.filter((id) => !skip.has(id));
    if (!todo.length) continue;
    // Notifikasi HP sekaligus untuk semua peserta.
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth, user_id").in("user_id", todo);
    pushed += await sendPushToSubs(admin, subs ?? [], { title: `🎤 ${e.title} ${when}`, body: `${jamWib(e.starts_at)}. Jangan sampai terlewat ya.`, url: "/event", tag: kind });
    for (const uid of todo) {
      let ok = false;
      if (wa(10)) {
        const { data: pr } = await admin.from("profiles").select("full_name, whatsapp").eq("id", uid).maybeSingle();
        if (pr?.whatsapp) {
          ok = await sendWa(pr.whatsapp, `${sapa("Halo", pr.full_name)}, *${e.title}* ${when}, ${jamWib(e.starts_at)} 🎤\n${e.meet_link && h === 0 ? `Link: ${e.meet_link}` : `Detail: ${SITE}/event`}`);
          if (ok) sent++;
          await new Promise((res) => setTimeout(res, 700));
        }
      }
      await admin.from("notification_log").insert({ user_id: uid, kind, status: ok ? "sent" : "push" });
      if (h === 0) await admin.from("event_registrations").update({ reminded: true }).eq("event_id", e.id).eq("user_id", uid);
    }
  }

  // Sesi mentoring dari paket Didampingi yang belum dipakai (SQL 174): sehari sesudah acara, lalu 7 dan 2 hari sebelum masa klaimnya habis.
  const { data: due } = await admin.rpc("mentoring_credits_due");
  for (const c of (due ?? []) as { id: string; user_id: string; title: string | null; until_date: string; stage: "buka" | "h7" | "h2" }[]) {
    const kind = `mcred_${c.id}_${c.stage}`;
    const { data: done } = await admin.from("notification_log").select("user_id").eq("kind", kind).eq("user_id", c.user_id).limit(1);
    if (done?.length) continue;
    const last = new Date(`${c.until_date}T00:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
    const title = c.stage === "buka" ? "Sesi mentoring Anda sudah bisa dipilih" : "Sesi mentoring Anda belum dipakai";
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth, user_id").eq("user_id", c.user_id);
    pushed += await sendPushToSubs(admin, subs ?? [], { title, body: `Pilih hari dan jamnya, paling lambat ${last}.`, url: "/mentoring", tag: kind });
    let ok = false;
    if (wa(10)) {
      const { data: pr } = await admin.from("profiles").select("full_name, whatsapp").eq("id", c.user_id).maybeSingle();
      if (pr?.whatsapp) {
        ok = await sendWa(pr.whatsapp, `${sapa("Halo", pr.full_name)}, Anda punya *1 sesi mentoring 1-on-1* dari ${c.title?.split(":")[0] ?? "paket Anda"} yang belum dipakai.\n\nPilih hari dan jam yang cocok, paling lambat *${last}*. Tidak perlu membayar lagi: ${SITE}/mentoring`);
        if (ok) sent++;
        await new Promise((res) => setTimeout(res, 700));
      }
    }
    await admin.from("notification_log").insert({ user_id: c.user_id, kind, status: ok ? "sent" : "push" });
  }

  // Pengingat pesanan yang belum dibayar (notifikasi transaksi: cukup nomor WA tersimpan, tanpa opt-in harian).
  const { data: pend } = await admin
    .from("orders")
    .select("id, user_id, title, amount, base_amount")
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString())
    .lt("created_at", new Date(Date.now() - 3 * 3_600_000).toISOString())
    .limit(50);
  const reminded = new Set<string>();
  const autoPay = await payAutoFor(admin);
  for (const o of pend ?? []) {
    if (!wa()) break;
    if (reminded.has(o.user_id)) continue;
    const { data: logs } = await admin.from("notification_log").select("id").eq("user_id", o.user_id).eq("kind", "order_reminder").gte("created_at", new Date(Date.now() - 20 * 3_600_000).toISOString()).limit(1);
    if (logs?.length) continue;
    const { data: pr } = await admin.from("profiles").select("full_name, whatsapp").eq("id", o.user_id).maybeSingle();
    if (!pr?.whatsapp) continue;
    const name = panggil(pr.full_name);
    const ok = await sendWa(
      pr.whatsapp,
      autoPay
        ? `${sapa("Halo", name)}, pesanan *${o.title}* (Rp${(o.base_amount ?? o.amount).toLocaleString("id-ID")}) masih menunggu pembayaran. Tinggal scan QRIS di sini, aktif otomatis:\n${SITE}/pesanan/${o.id}`
        : `${sapa("Halo", name)}, pesanan *${o.title}* (Rp${o.amount.toLocaleString("id-ID")}) masih menunggu pembayaran. Lanjutkan di sini:\n${SITE}/pesanan/${o.id}\n\nSudah bayar? Kirim bukti lewat tombol "Konfirmasi via WhatsApp" di halaman itu.`,
    );
    await admin.from("notification_log").insert({ user_id: o.user_id, kind: "order_reminder", status: ok ? "sent" : "failed" });
    reminded.add(o.user_id);
    if (ok) sent++;
    await new Promise((r) => setTimeout(r, 700));
  }

  // Ucapan ulang tahun + promo spesial (sekali setahun, untuk member yang menyimpan nomor WA & tanggal lahir).
  const mmdd = today.slice(5);
  const { rows: bdays } = await pageAll<{ id: string; full_name: string | null; whatsapp: string; birth_date: string }>((a, b) =>
    admin.from("profiles").select("id, full_name, whatsapp, birth_date").not("birth_date", "is", null).not("whatsapp", "is", null).order("id").range(a, b),
  );
  const promo = String(setting("birthday_promo") ?? "").trim();
  for (const u of bdays.filter((b) => String(b.birth_date).slice(5) === mmdd)) {
    if (!wa()) break;
    const kind = `birthday_${today.slice(0, 4)}`;
    const { data: logs } = await admin.from("notification_log").select("id").eq("user_id", u.id).eq("kind", kind).limit(1);
    if (logs?.length) continue;
    const name = panggil(u.full_name);
    // Kode pribadi ulang tahun (SQL 083): diskon tambahan di atas kupon, khusus paket tahunan. Error = SQL belum dijalankan.
    const extra = Math.min(90, Math.max(0, Number(setting("birthday_discount") ?? 40)));
    const gift = extra > 0 ? await admin.rpc("birthday_code_for", { p_user: u.id }).then((r) => (r.error ? null : (r.data as { code?: string; valid_until?: string } | null)), () => null) : null;
    let giftText = "";
    if (gift?.code) {
      const list = Number(setting("plus_price_yearly") ?? 1380000) || 1380000;
      const coupon = Math.min(90, Math.max(0, Number(setting("coupon_discount") ?? 50)));
      const after = Math.round((list * (100 - coupon) * (100 - extra)) / 10000 / 1000) * 1000;
      const until = gift.valid_until ? new Date(gift.valid_until).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" }) : "";
      giftText = `\n\n🎁 Hadiah ulang tahun: diskon tambahan ${extra}% untuk EClub Plus / Pro AI tahunan. Plus tahunan dari ~Rp${list.toLocaleString("id-ID")}~ jadi *Rp${after.toLocaleString("id-ID")}*.\nKode: *${gift.code}*${until ? ` (berlaku sampai ${until})` : ""}`;
    }
    const ok = await sendWa(u.whatsapp as string, `${sapa("Selamat ulang tahun", name, ", ")}! 🎂🎉\n\nSemoga tahun ini penuh kebaikan, sehat, dan satu per satu mimpi Anda terwujud. Tim EClub bangga berjalan bersama Anda.${giftText}${promo ? `\n\n🎁 ${promo}` : ""}\n\n${SITE}/today`);
    await admin.from("notification_log").insert({ user_id: u.id, kind, status: ok ? "sent" : "failed" });
    if (ok) sent++;
    await new Promise((r) => setTimeout(r, 700));
  }

  // Pengingat perpanjangan lewat WhatsApp (H-7, H-3, H-1 sesuai pengaturan) + sehari setelah berakhir.
  // Pro AI yang masih punya sisa Plus diingatkan saat Pro AI-nya habis, lalu lagi saat Plus-nya habis (lib/sub.ts).
  const subFrom = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const subTo = new Date(Date.now() + 31 * 86_400_000).toISOString();
  const { data: subs } = await admin
    .from("profiles")
    .select("id, full_name, whatsapp, plan, plan_expires_at, pro_until, trial_ends_at")
    .eq("plan", "plus")
    .not("whatsapp", "is", null)
    .or(`and(plan_expires_at.gt.${subFrom},plan_expires_at.lt.${subTo}),and(pro_until.gt.${subFrom},pro_until.lt.${subTo})`)
    .order("plan_expires_at")
    .limit(1000);
  for (const u of subs ?? []) {
    if (!wa()) break;
    // Trial: cukup 2 pesan, H-1 dan sehari setelah berakhir.
    const e = endEvents(u).find((x) => {
      const d = wibDays(x.at);
      return d === -1 || (x.trial ? d === 1 : renewalDays.includes(d));
    });
    if (!e) continue;
    const days = wibDays(e.at);
    const kind = (e.trial ? "trial_" : e.tier === "pro" ? "pro_" : "") + (days < 0 ? "renew_ended" : `renew_${days}`);
    const { data: logs } = await admin.from("notification_log").select("id").eq("user_id", u.id).eq("kind", kind).gte("created_at", new Date(Date.now() - 5 * 86_400_000).toISOString()).limit(1);
    if (logs?.length) continue;
    const name = panggil(u.full_name);
    const m = subMessage(e, days, { coupon, retentionMonths });
    const ok = await sendWa(u.whatsapp as string, `${sapa("Halo", name)} 👋\n\n*${m.title}*\n${m.body}\n\n${m.cta}:\n${SITE}${m.url}`);
    await admin.from("notification_log").insert({ user_id: u.id, kind, status: ok ? "sent" : "failed" });
    if (ok) sent++;
    await new Promise((r) => setTimeout(r, 700));
  }

  // Anggota grup WA khusus yang langganannya habis (SQL 129): diajak aktif lagi selama masa tenggang.
  try {
    if (wa()) sent += await sendWaGroupReminders(admin, Math.min(10, MAX_PER_RUN - sent), coupon, sendWa);
  } catch (e) {
    console.error("grup wa", e);
  }

  return NextResponse.json({ ok: true, pushed, sent });
}
