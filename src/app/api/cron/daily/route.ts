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
import { sendPushToSubs, subsFor } from "@/lib/push";
import { sendDebtReminders } from "@/lib/debt-reminders";
import { sendLeaderWeekly } from "@/lib/team-weekly";
import { sendScheduledReports } from "@/lib/team-report-cron";
import { runProofRetention } from "@/lib/proof-retention";
import { splitMembers, taskUrl } from "@/lib/team-notify";

export const runtime = "nodejs";
export const maxDuration = 60;

let MAX_PER_RUN = 40; // diatur admin lewat app_settings.wa_daily_max (maks 70 agar selesai < 60 detik)
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";

/** Dipanggil Vercel Cron setiap pagi (07.00 WIB): notifikasi HP (penyemangat & pengumuman), lalu WA transaksi (pesanan, ulang tahun, perpanjangan, jadwal). */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ ok: false, error: "not configured" }, { status: 500 });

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
      pushed += await sendPushToSubs(admin, await subsFor(admin, "all"), { title, body: motivationOfDay(today), url: "/today", tag: "morning" });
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
      const [{ data: done }, { data: irr }] = await Promise.all([
        admin.from("assessment_results").select("user_id").eq("assessment_key", "ritme_ack").limit(20000),
        admin.from("income_profiles").select("user_id").contains("sources", [{ irregular: true }]),
      ]);
      const skip = new Set((irr ?? []).map((r) => r.user_id as string));
      const ids = [...new Set((done ?? []).map((r) => r.user_id as string))].filter((id) => !skip.has(id));
      for (let i = 0; i < ids.length; i += 200) {
        const { data: subs } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", ids.slice(i, i + 200));
        if (subs?.length) pushed += await sendPushToSubs(admin, subs, { title: "Bulan baru, cek arah lagi 🧭", body: "Ada yang berubah bulan lalu? Perbarui penghasilan, pengeluaran, dan rencana Anda. 2 menit saja.", url: "/dashboard#perbarui", tag: "journey-month" });
      }
    } catch (e) {
      console.error("journey month push", e);
    }
  }
  // Poin checklist yang deadline-nya hari ini (SQL 028/064): kabari orang yang di-CC (lonceng + HP).
  try {
    const { data: due } = await admin.from("ws_task_items").select("*, ws_tasks(status, archived)").eq("plan_date", today).eq("done", false).not("assignee_id", "is", null).limit(3000);
    type Due = { assignee_id: string; title: string; task_id: string; workspace_id: string; outcome?: string | null; ws_tasks: { status: string; archived?: boolean } | null };
    const byUser = new Map<string, Due[]>();
    for (const d of (due ?? []) as unknown as Due[]) if (d.ws_tasks?.status === "open" && !d.ws_tasks.archived && !d.outcome) byUser.set(d.assignee_id, [...(byUser.get(d.assignee_id) ?? []), d]);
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
  if (!waConfigured()) return NextResponse.json({ ok: true, pushed, sent: 0 });
  MAX_PER_RUN = Math.min(70, Math.max(1, Number(setting("wa_daily_max")) || 40));
  const renewalDays = String(setting("renewal_days") ?? "7,3,1").split(/[,\s]+/).map(Number).filter((n) => n > 0 && n <= 30);

  let sent = 0;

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
    if (sent >= MAX_PER_RUN || reminded.has(o.user_id)) continue;
    const { data: logs } = await admin.from("notification_log").select("id").eq("user_id", o.user_id).eq("kind", "order_reminder").gte("created_at", new Date(Date.now() - 20 * 3_600_000).toISOString()).limit(1);
    if (logs?.length) continue;
    const { data: pr } = await admin.from("profiles").select("full_name, whatsapp").eq("id", o.user_id).maybeSingle();
    if (!pr?.whatsapp) continue;
    const name = (pr.full_name || "Sahabat").split(" ")[0];
    const ok = await sendWa(
      pr.whatsapp,
      autoPay
        ? `Halo ${name}, pesanan *${o.title}* (Rp${(o.base_amount ?? o.amount).toLocaleString("id-ID")}) masih menunggu pembayaran. Tinggal scan QRIS di sini, aktif otomatis:\n${SITE}/pesanan/${o.id}`
        : `Halo ${name}, pesanan *${o.title}* (Rp${o.amount.toLocaleString("id-ID")}) masih menunggu pembayaran. Lanjutkan di sini:\n${SITE}/pesanan/${o.id}\n\nSudah bayar? Kirim bukti lewat tombol "Konfirmasi via WhatsApp" di halaman itu.`,
    );
    await admin.from("notification_log").insert({ user_id: o.user_id, kind: "order_reminder", status: ok ? "sent" : "failed" });
    reminded.add(o.user_id);
    if (ok) sent++;
    await new Promise((r) => setTimeout(r, 700));
  }

  // Ucapan ulang tahun + promo spesial (sekali setahun, untuk member yang menyimpan nomor WA & tanggal lahir).
  const mmdd = today.slice(5);
  const { data: bdays } = await admin.from("profiles").select("id, full_name, whatsapp, birth_date").not("birth_date", "is", null).not("whatsapp", "is", null).limit(5000);
  const promo = String(setting("birthday_promo") ?? "").trim();
  for (const u of (bdays ?? []).filter((b) => String(b.birth_date).slice(5) === mmdd)) {
    if (sent >= MAX_PER_RUN) break;
    const kind = `birthday_${today.slice(0, 4)}`;
    const { data: logs } = await admin.from("notification_log").select("id").eq("user_id", u.id).eq("kind", kind).limit(1);
    if (logs?.length) continue;
    const name = (u.full_name || "Sahabat").split(" ")[0];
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
    const ok = await sendWa(u.whatsapp as string, `Selamat ulang tahun, ${name}! 🎂🎉\n\nSemoga tahun ini penuh kebaikan, sehat, dan satu per satu mimpi Anda terwujud. Tim EClub bangga berjalan bersama Anda.${giftText}${promo ? `\n\n🎁 ${promo}` : ""}\n\n${SITE}/today`);
    await admin.from("notification_log").insert({ user_id: u.id, kind, status: ok ? "sent" : "failed" });
    if (ok) sent++;
    await new Promise((r) => setTimeout(r, 700));
  }

  // Pengingat perpanjangan EClub Plus (H-7, H-3, H-1 sesuai pengaturan) + sehari setelah berakhir.
  const { data: subs } = await admin
    .from("profiles")
    .select("id, full_name, whatsapp, plan_expires_at")
    .eq("plan", "plus")
    .not("whatsapp", "is", null)
    .not("plan_expires_at", "is", null)
    .gt("plan_expires_at", new Date(Date.now() - 2 * 86_400_000).toISOString())
    .lt("plan_expires_at", new Date(Date.now() + 31 * 86_400_000).toISOString())
    .limit(200);
  // Yang masih dalam Trial Plus mendapat pesan khusus trial (kolom dari SQL 041; diabaikan bila belum ada).
  const trialIds = new Set<string>();
  // Member Pro AI yang masa Pro-nya berakhir bersamaan dengan masa paketnya: pesan & link Pro AI (SQL 046; diabaikan bila belum ada).
  const proIds = new Set<string>();
  if (subs?.length) {
    const { data: tr } = await admin.from("profiles").select("id, trial_ends_at, plan_expires_at").in("id", subs.map((u) => u.id));
    for (const t of (tr ?? []) as { id: string; trial_ends_at: string | null; plan_expires_at: string | null }[]) {
      if (t.trial_ends_at && t.trial_ends_at === t.plan_expires_at) trialIds.add(t.id);
    }
    const { data: pr } = await admin.from("profiles").select("id, pro_until, plan_expires_at").in("id", subs.map((u) => u.id));
    for (const t of (pr ?? []) as { id: string; pro_until: string | null; plan_expires_at: string | null }[]) {
      if (t.pro_until && t.plan_expires_at && Math.abs(new Date(t.pro_until).getTime() - new Date(t.plan_expires_at).getTime()) < 86_400_000) proIds.add(t.id);
    }
  }
  const coupon = await (async () => {
    const { data: c } = await admin.from("app_settings").select("key, value").in("key", ["general_coupon_code", "coupon_discount"]);
    const get = (k: string) => (c ?? []).find((x) => x.key === k)?.value as unknown;
    const code = String(get("general_coupon_code") ?? "NEWECLUB").trim().toUpperCase();
    const pct = Number(get("coupon_discount") ?? 50);
    return code && pct > 0 ? `\n\nPakai kupon *${code}* supaya hemat ${pct}%.` : "";
  })();
  for (const u of subs ?? []) {
    if (sent >= MAX_PER_RUN) break;
    const exp = new Date(u.plan_expires_at as string);
    const expDay = exp.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    const days = Math.round((new Date(expDay + "T00:00:00Z").getTime() - new Date(today + "T00:00:00Z").getTime()) / 86_400_000);
    const ended = days === -1;
    const trial = trialIds.has(u.id);
    // Trial: cukup 2 pesan, H-1 dan sehari setelah berakhir.
    if (trial ? !ended && days !== 1 : !ended && !renewalDays.includes(days)) continue;
    const kind = (trial ? "trial_" : proIds.has(u.id) ? "pro_" : "") + (ended ? "renew_ended" : `renew_${days}`);
    const { data: logs } = await admin.from("notification_log").select("id").eq("user_id", u.id).eq("kind", kind).gte("created_at", new Date(Date.now() - 5 * 86_400_000).toISOString()).limit(1);
    if (logs?.length) continue;
    const name = (u.full_name || "Sahabat").split(" ")[0];
    const tgl = exp.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
    const pro = proIds.has(u.id);
    const msg = trial
      ? ended
        ? `Halo ${name}, Trial EClub Plus Anda selesai kemarin. Semua data Anda tetap aman, tapi fitur Plus (laporan keuangan, kekayaan bersih, ide Peta Income) sekarang terkunci lagi.${coupon}\n\nBuka lagi di sini: ${SITE}/beli/plus`
        : `Halo ${name} 👋 Trial EClub Plus Anda berakhir besok (${tgl}).\n\nSupaya laporan keuangan, kekayaan bersih, dan semua fitur Plus tetap terbuka tanpa jeda, lanjutkan Plus sekarang.${coupon}\n\n${SITE}/beli/plus`
      : pro
      ? ended
        ? `Halo ${name}, masa EClub Pro AI Anda berakhir kemarin. Data dan riwayat Anda tetap aman, tapi asisten AI dan fitur Plus (laporan laba rugi, affiliate, harga khusus mentoring) sedang terkunci.\n\nAktifkan lagi di sini: ${SITE}/beli/pro`
        : `Halo ${name} 👋 EClub Pro AI Anda berakhir ${days === 1 ? "besok" : `dalam ${days} hari`} (${tgl}).\n\nPerpanjang sekarang supaya asisten AI, pengingat cerdas, laporan keuangan, dan komisi affiliate Anda tetap jalan tanpa jeda:\n${SITE}/beli/pro`
      : ended
      ? `Halo ${name}, masa EClub Plus Anda berakhir kemarin. Data Anda tetap aman, tapi fitur Plus (laporan laba rugi, affiliate, harga khusus mentoring) sedang terkunci.\n\nAktifkan lagi di sini: ${SITE}/beli/plus`
      : `Halo ${name} 👋 EClub Plus Anda berakhir ${days === 1 ? "besok" : `dalam ${days} hari`} (${tgl}).\n\nPerpanjang sekarang supaya laporan keuangan, kode kupon affiliate, dan komisi Anda tetap aktif tanpa jeda:\n${SITE}/beli/plus`;
    const ok = await sendWa(u.whatsapp as string, msg);
    await admin.from("notification_log").insert({ user_id: u.id, kind, status: ok ? "sent" : "failed" });
    if (ok) sent++;
    await new Promise((r) => setTimeout(r, 700));
  }

  // Anggota grup WA khusus yang langganannya habis (SQL 129): diajak aktif lagi selama masa tenggang.
  try {
    sent += await sendWaGroupReminders(admin, Math.min(10, MAX_PER_RUN - sent), coupon, sendWa);
  } catch (e) {
    console.error("grup wa", e);
  }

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
    if (sent >= MAX_PER_RUN) break;
    const { data: pr } = await admin.from("profiles").select("full_name, whatsapp").eq("id", b.user_id).maybeSingle();
    await admin.from("mentoring_bookings").update({ reminded: true }).eq("id", b.id);
    if (!pr?.whatsapp) continue;
    const s = b.mentoring_slots;
    const ok = await sendWa(pr.whatsapp, `Halo ${(pr.full_name || "Sahabat").split(" ")[0]}, pengingat sesi mentoring dengan *${s.mentor}* ${jamWib(s.starts_at)} 🗓️\n${s.meet_link ? `Link: ${s.meet_link}` : `Detail: ${SITE}/mentoring`}\n\nSiapkan 1 masalah utama yang ingin dibahas ya.`);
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
      if (sent < MAX_PER_RUN) {
        const { data: pr } = await admin.from("profiles").select("full_name, whatsapp").eq("id", uid).maybeSingle();
        if (pr?.whatsapp) {
          ok = await sendWa(pr.whatsapp, `Halo ${(pr.full_name || "Sahabat").split(" ")[0]}, *${e.title}* ${when}, ${jamWib(e.starts_at)} 🎤\n${e.meet_link && h === 0 ? `Link: ${e.meet_link}` : `Detail: ${SITE}/event`}`);
          if (ok) sent++;
          await new Promise((res) => setTimeout(res, 700));
        }
      }
      await admin.from("notification_log").insert({ user_id: uid, kind, status: ok ? "sent" : "push" });
      if (h === 0) await admin.from("event_registrations").update({ reminded: true }).eq("event_id", e.id).eq("user_id", uid);
    }
  }

  return NextResponse.json({ ok: true, pushed, sent });
}
