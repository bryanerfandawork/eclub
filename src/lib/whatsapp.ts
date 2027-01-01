import { panggil, sapa } from "./greet";
import { payAutoFor } from "@/lib/payments/mutasiku";
import "server-only";
import { subState, subUntilText, type SubRow } from "./sub";
import { createAdminClient } from "./supabase/admin";
import { rupiah } from "./format";
import { waGroupInviteText } from "./wa-group-server";

/** Ubah 08xx / +628xx / 628xx menjadi 628xx. null jika tidak valid. */
export function normalizeWa(input: string): string | null {
  const d = input.replace(/[^\d]/g, "").replace(/^0/, "62");
  return /^62\d{8,13}$/.test(d) ? d : null;
}

export const waConfigured = () => !!process.env.FONNTE_TOKEN;

/**
 * Nomor yang tersimpan di akun tetapi belum dicek dengan kode (SQL 152): jangan dikirimi pesan, bisa jadi milik orang lain.
 * Nomor yang tidak ada di akun mana pun (mis. admin) tidak ditahan. Sebelum SQL 152: tidak ada yang ditahan.
 */
async function unverifiedNumbers(numbers: string[]): Promise<Set<string>> {
  const admin = createAdminClient();
  if (!admin || !numbers.length) return new Set();
  const { data, error } = await admin.from("profiles").select("whatsapp, wa_verified_at").in("whatsapp", numbers.slice(0, 200)).limit(1000);
  if (error) return new Set();
  const known = new Set<string>();
  const good = new Set<string>();
  for (const p of (data ?? []) as { whatsapp: string; wa_verified_at: string | null }[]) {
    known.add(p.whatsapp);
    if (p.wa_verified_at) good.add(p.whatsapp);
  }
  return new Set([...known].filter((x) => !good.has(x)));
}

/** Kirim satu pesan lewat Fonnte. unverified: true hanya untuk kode cek nomor dan membalas orang yang menulis lebih dulu. */
export async function sendWa(target: string, message: string, opts: { unverified?: boolean } = {}): Promise<boolean> {
  const token = process.env.FONNTE_TOKEN;
  if (!token) return false;
  if (!opts.unverified && (await unverifiedNumbers([target])).size) return false;
  try {
    const body = new URLSearchParams({ target, message, countryCode: "62" });
    const res = await fetch("https://api.fonnte.com/send", { method: "POST", headers: { Authorization: token }, body });
    const data = (await res.json().catch(() => ({}))) as { status?: boolean; reason?: string };
    const ok = res.ok && data.status !== false;
    if (!ok) console.error("sendWa gagal", res.status, data.reason ?? "");
    return ok;
  } catch {
    return false;
  }
}

const SITE = () => process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";

/** Konfirmasi pembayaran lunas ke pembeli (jika mengaktifkan WhatsApp). Tidak pernah melempar error. */
export async function notifyOrderPaid(orderId: string) {
  try {
    const admin = createAdminClient();
    if (!admin || !waConfigured()) return;
    const { data: order } = await admin.from("orders").select("*").eq("id", orderId).maybeSingle();
    if (!order || order.status !== "paid") return;
    const { data: p } = await admin.from("profiles").select("full_name, whatsapp, plan, plan_expires_at, pro_until, trial_ends_at").eq("id", order.user_id).maybeSingle();
    if (!p?.whatsapp) return; // notifikasi transaksi: cukup nomor tersimpan
    const name = panggil(p.full_name);
    // Paket Plus / Pro AI: sertakan link grup khusus (SQL 129), kecuali sudah bergabung.
    const group = String(order.product).startsWith("plus") ? await waGroupInviteText(admin, order.user_id, "member").catch(() => "") : "";
    const until = String(order.product).startsWith("plus") ? subUntilText(subState(p as unknown as SubRow)) : "";
    const ok = await sendWa(
      p.whatsapp,
      `${sapa("Halo", name)}, pembayaran ${rupiah(order.provider === "mutasiku" ? (order.pay_total ?? order.base_amount) : order.amount)} untuk *${order.title}* sudah kami terima. Terima kasih! ✅\n\n${until ? `${until}.\n\nBuka EClub` : "Akses Anda sudah aktif"}: ${SITE()}/dashboard${group}`,
    );
    await admin.from("notification_log").insert({ user_id: order.user_id, kind: "payment", status: ok ? "sent" : "failed" });
  } catch (e) {
    console.error("notifyOrderPaid", e);
  }
}

const idr = (n: number) => "Rp" + n.toLocaleString("id-ID");

async function orderContext(orderId: string) {
  const admin = createAdminClient();
  if (!admin || !waConfigured()) return null;
  const { data: order } = await admin.from("orders").select("id, user_id, title, amount, base_amount, status, created_at, expires_at").eq("id", orderId).maybeSingle();
  if (!order) return null;
  const { data: p } = await admin.from("profiles").select("full_name, whatsapp").eq("id", order.user_id).maybeSingle();
  const { data: s } = await admin.from("app_settings").select("value").eq("key", "admin_whatsapp").maybeSingle();
  const adminWa = normalizeWa(String((s?.value as string) ?? ""));
  return { admin, order, name: panggil(p?.full_name), userWa: (p?.whatsapp as string | null) ?? null, adminWa };
}

/** Pesanan baru: instruksi bayar ke pembeli + kabar ke admin. Notifikasi transaksi dikirim bila nomor tersimpan. */
export async function notifyOrderCreated(orderId: string, notifyAdmin = true) {
  try {
    const c = await orderContext(orderId);
    if (!c) return;
    const link = `${SITE()}/pesanan/${c.order.id}`;
    const auto = await payAutoFor(c.admin);
    if (c.userWa) {
      const ok = await sendWa(
        c.userWa,
        auto
          ? `Halo ${c.name}, pesanan *${c.order.title}* sudah dibuat.\n\nTotal bayar: *${idr(c.order.base_amount)}*.\n\nBuka link ini lalu scan QRIS-nya (bisa pakai aplikasi bank atau e-wallet apa pun):\n${link}\n\nPaket aktif otomatis dalam hitungan detik setelah bayar, tanpa perlu kirim bukti.`
          : `Halo ${c.name}, pesanan *${c.order.title}* sudah dibuat.\n\nTotal bayar: *${idr(c.order.amount)}* (mohon transfer persis termasuk 3 angka terakhir).\n\nCara bayar & konfirmasi: ${link}\n\nSetelah membayar, kirim bukti transfer lewat tombol "Konfirmasi via WhatsApp" di halaman tersebut.`,
      );
      await c.admin.from("notification_log").insert({ user_id: c.order.user_id, kind: "order_created", status: ok ? "sent" : "failed" });
    }
    if (notifyAdmin && c.adminWa) await sendWa(c.adminWa, `🛒 Pesanan baru: ${c.order.title} · ${idr(auto ? c.order.base_amount : c.order.amount)} dari ${c.name}.\nKode: ${c.order.id.slice(0, 8).toUpperCase()}\nCek di ${SITE()}/admin/pesanan`);
  } catch (e) {
    console.error("notifyOrderCreated", e);
  }
}

export async function notifyOrderCancelled(orderId: string) {
  try {
    const c = await orderContext(orderId);
    if (!c || !c.userWa) return;
    const ok = await sendWa(c.userWa, `Halo ${c.name}, pesanan *${c.order.title}* (${idr(c.order.amount)}) dibatalkan. Jika Anda sudah terlanjur membayar atau merasa ini keliru, balas pesan ini atau hubungi admin EClub.`);
    await c.admin.from("notification_log").insert({ user_id: c.order.user_id, kind: "order_cancelled", status: ok ? "sent" : "failed" });
  } catch (e) {
    console.error("notifyOrderCancelled", e);
  }
}

/** Kabar komisi affiliate ke pengajak saat pesanan orang yang diajak lunas. */
export async function notifyCommission(orderId: string) {
  try {
    const admin = createAdminClient();
    if (!admin || !waConfigured()) return;
    // Bisa lebih dari 1 baris: komisi langsung (tingkat 1) + Bonus Bertumbuh tingkat 2/3 (SQL 110).
    const { data: rows } = await admin.from("affiliate_commissions").select("*").eq("order_id", orderId);
    for (const c of rows ?? []) {
      const { data: p } = await admin.from("profiles").select("full_name, whatsapp").eq("id", c.referrer_id).maybeSingle();
      if (!p?.whatsapp) continue;
      const name = panggil(p.full_name);
      const lvl = Number(c.level ?? 1);
      const what = lvl > 1 ? `Bonus Bertumbuh tingkat ${lvl} *${idr(Number(c.amount))}* (teman dari teman Anda membeli)` : `komisi affiliate baru *${idr(Number(c.amount))}* dari orang yang Anda ajak`;
      const group = lvl === 1 ? await waGroupInviteText(admin, c.referrer_id, "affiliate", true).catch(() => "") : "";
      await sendWa(p.whatsapp, `${sapa("Selamat", name)}! 🎉 Ada ${what}. Bisa dicairkan mulai ${new Date(c.available_at).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}.\n\nLihat: ${SITE()}/affiliate${group}`);
    }
  } catch (e) {
    console.error("notifyCommission", e);
  }
}

/** Permintaan pencairan: kabar ke admin. Status diproses: kabar ke member. */
export async function notifyPayout(payoutId: string, event: "requested" | "processed") {
  try {
    const admin = createAdminClient();
    if (!admin || !waConfigured()) return;
    const { data: o } = await admin.from("affiliate_payouts").select("user_id, amount, status, note").eq("id", payoutId).maybeSingle();
    if (!o) return;
    const { data: p } = await admin.from("profiles").select("full_name, whatsapp").eq("id", o.user_id).maybeSingle();
    const name = panggil(p?.full_name);
    if (event === "requested") {
      const { data: s } = await admin.from("app_settings").select("value").eq("key", "admin_whatsapp").maybeSingle();
      const adminWa = normalizeWa(String((s?.value as string) ?? ""));
      if (adminWa) await sendWa(adminWa, `💸 Permintaan pencairan affiliate ${idr(Number(o.amount))} dari ${p?.full_name ?? "member"}.\nProses di ${SITE()}/admin/affiliate`);
    } else if (p?.whatsapp) {
      await sendWa(
        p.whatsapp,
        o.status === "paid"
          ? `${sapa("Halo", name)}, pencairan komisi *${idr(Number(o.amount))}* sudah kami transfer ke rekening Anda. Terima kasih sudah mengajak teman bertumbuh bersama EClub! 🙏`
          : `${sapa("Halo", name)}, permintaan pencairan ${idr(Number(o.amount))} belum bisa kami proses.${o.note ? ` Catatan: ${o.note}` : ""} Saldo kembali ke akun affiliate Anda: ${SITE()}/affiliate`,
      );
    }
  } catch (e) {
    console.error("notifyPayout", e);
  }
}

const wib = (iso: string) => new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB";

/** Konfirmasi jadwal mentoring / event (gratis langsung, atau setelah lunas) ke member + admin. */
export async function notifyScheduleConfirmed(kind: "mentoring" | "event", refId: string, userId?: string) {
  try {
    const admin = createAdminClient();
    if (!admin || !waConfigured()) return;
    let uid = userId;
    if (!uid) {
      const supa = await (await import("./supabase/server")).createClient();
      uid = (await supa.auth.getUser()).data.user?.id;
    }
    if (!uid) return;
    const { data: p } = await admin.from("profiles").select("full_name, whatsapp").eq("id", uid).maybeSingle();
    const name = panggil(p?.full_name);
    const { data: s } = await admin.from("app_settings").select("value").eq("key", "admin_whatsapp").maybeSingle();
    const adminWa = normalizeWa(String((s?.value as string) ?? ""));
    if (kind === "mentoring") {
      const { data: slot } = await admin.from("mentoring_slots").select("mentor, starts_at, meet_link").eq("id", refId).maybeSingle();
      if (!slot) return;
      if (p?.whatsapp) await sendWa(p.whatsapp, `${sapa("Halo", name)}, sesi mentoring Anda dengan *${slot.mentor}* terkonfirmasi ✅\n\n🗓️ ${wib(slot.starts_at)}\n${slot.meet_link ? `🔗 ${slot.meet_link}` : "Link meeting akan dikirim sebelum sesi."}\n\nDetail: ${SITE()}/mentoring`);
      if (adminWa) await sendWa(adminWa, `📅 Booking mentoring: ${p?.full_name ?? "member"} · ${wib(slot.starts_at)}. Lihat ${SITE()}/admin/jadwal`);
    } else {
      const { data: e } = await admin.from("events").select("title, starts_at, meet_link").eq("id", refId).maybeSingle();
      if (!e) return;
      if (p?.whatsapp) await sendWa(p.whatsapp, `${sapa("Halo", name)}, Anda terdaftar di *${e.title}* ✅\n\n🗓️ ${wib(e.starts_at)}\n${e.meet_link ? `🔗 ${e.meet_link}` : "Link akan dikirim sebelum acara."}\n\nDetail: ${SITE()}/event`);
    }
  } catch (e) {
    console.error("notifyScheduleConfirmed", e);
  }
}

/** Sesi mentoring dibatalkan admin: member memilih jam baru tanpa membayar lagi. */
export async function notifyMentoringMoved(slotId: string, userId: string) {
  try {
    const admin = createAdminClient();
    if (!admin) return;
    const [{ data: slot }, { data: p }] = await Promise.all([
      admin.from("mentoring_slots").select("starts_at").eq("id", slotId).maybeSingle(),
      admin.from("profiles").select("full_name, whatsapp").eq("id", userId).maybeSingle(),
    ]);
    if (slot && p?.whatsapp) await sendWa(p.whatsapp, `${sapa("Halo", p.full_name)}, mohon maaf, sesi mentoring ${wib(slot.starts_at)} perlu dipindah.\n\nSesi Anda tidak hangus. Pilih jam baru tanpa membayar lagi: ${SITE()}/mentoring`);
  } catch (e) {
    console.error("notifyMentoringMoved", e);
  }
}

/** Setelah pesanan mentoring/event lunas. */
export async function notifyItemPaid(orderId: string) {
  try {
    const admin = createAdminClient();
    if (!admin) return;
    const { data: o } = await admin.from("orders").select("product, ref_id, user_id, status").eq("id", orderId).maybeSingle();
    if (!o || o.status !== "paid" || !o.ref_id || (o.product !== "mentoring" && o.product !== "event")) return;
    await notifyScheduleConfirmed(o.product, o.ref_id, o.user_id);
  } catch (e) {
    console.error("notifyItemPaid", e);
  }
}

/** Kabar ke admin saat ada permintaan in-house training / kolaborasi. */
export async function notifyInquiry(summary: string) {
  try {
    const admin = createAdminClient();
    if (!admin || !waConfigured()) return;
    const { data: s } = await admin.from("app_settings").select("value").eq("key", "admin_whatsapp").maybeSingle();
    const adminWa = normalizeWa(String((s?.value as string) ?? ""));
    if (adminWa) await sendWa(adminWa, `🤝 Permintaan kolaborasi baru\n${summary}\n\nLihat: ${SITE()}/admin/kolaborasi`);
  } catch (e) {
    console.error("notifyInquiry", e);
  }
}

/** Kabarkan event ke member yang berdomisili di kota/kabupaten event (maks 60 pesan per kirim). */
export async function notifyEventCity(eventId: string): Promise<{ sent: number; total: number }> {
  const admin = createAdminClient();
  if (!admin || !waConfigured()) return { sent: 0, total: 0 };
  const { data: e } = await admin.from("events").select("id, title, starts_at, regency, location, price, plus_price").eq("id", eventId).maybeSingle();
  if (!e?.regency) return { sent: 0, total: 0 };
  const { data: users } = await admin.from("profiles").select("id, full_name, whatsapp").eq("regency", e.regency).eq("wa_opt_in", true).not("whatsapp", "is", null).limit(300);
  const { data: logs } = await admin.from("notification_log").select("user_id").eq("kind", `event_city_${e.id.slice(0, 8)}`);
  const done = new Set((logs ?? []).map((l) => l.user_id));
  const todo = (users ?? []).filter((u) => !done.has(u.id));
  let sent = 0;
  for (const u of todo.slice(0, 60)) {
    const name = panggil(u.full_name);
    const ok = await sendWa(
      u.whatsapp as string,
      `${sapa("Halo", name)} 👋 Ada event EClub di kota Anda!\n\n*${e.title}*\n🗓️ ${wib(e.starts_at)}${e.location ? `\n📍 ${e.location}` : ""}\n${e.price > 0 ? `💳 ${idr(e.price)} (member Plus ${e.plus_price > 0 ? idr(e.plus_price) : "gratis"})` : "🎟️ Gratis"}\n\nDaftar: ${SITE()}/event`,
    );
    await admin.from("notification_log").insert({ user_id: u.id, kind: `event_city_${e.id.slice(0, 8)}`, status: ok ? "sent" : "failed" });
    if (ok) sent++;
    await new Promise((r) => setTimeout(r, 700));
  }
  return { sent, total: todo.length };
}

/**
 * Blasting WA lewat antrean Fonnte: banyak nomor dalam satu permintaan, Fonnte yang memberi jeda acak
 * antar pesan (lebih aman dari blokir). {name} di pesan diganti nama depan penerima oleh Fonnte.
 */
export async function sendWaBlast(targets: { wa: string; name: string }[], message: string): Promise<{ sent: number; failed: number; reason?: string }> {
  const token = process.env.FONNTE_TOKEN;
  if (!token) return { sent: 0, failed: targets.length, reason: "FONNTE_TOKEN belum diisi" };
  let sent = 0;
  let failed = 0;
  let reason: string | undefined;
  for (let i = 0; i < targets.length; i += 100) {
    const all = targets.slice(i, i + 100);
    const hold = await unverifiedNumbers(all.map((t) => t.wa));
    const chunk = all.filter((t) => !hold.has(t.wa));
    if (!chunk.length) continue;
    const target = chunk.map((t) => (t.name ? `${t.wa}|${t.name.replace(/[|,]/g, " ")}` : t.wa)).join(",");
    try {
      const body = new URLSearchParams({ target, message, countryCode: "62", delay: "8-20" });
      const res = await fetch("https://api.fonnte.com/send", { method: "POST", headers: { Authorization: token }, body });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const ok = res.ok && (data.status ?? data.Status) !== false;
      if (ok) sent += chunk.length;
      else {
        failed += chunk.length;
        reason = String(data.reason ?? data.detail ?? res.status);
        console.error("sendWaBlast gagal", reason);
      }
    } catch (e) {
      failed += chunk.length;
      reason = "koneksi ke Fonnte gagal";
      console.error("sendWaBlast", e);
    }
  }
  return { sent, failed, reason };
}

/** Sapaan WhatsApp sekali setelah member mengisi nomor WA. Tidak pernah melempar error. */
export async function notifyWelcome(userId: string, wa: string) {
  try {
    if (!waConfigured()) return;
    const admin = createAdminClient();
    if (!admin) return;
    const { count } = await admin.from("notification_log").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("kind", "wa_welcome");
    if (count) return;
    const { data: p } = await admin.from("profiles").select("full_name").eq("id", userId).maybeSingle();
    const name = panggil(p?.full_name as string);
    const ok = await sendWa(
      wa,
      `${sapa("Halo", name)}, selamat datang di *EClub*! 👋\n\nNomor ini sudah tersimpan, jadi info pesanan, jadwal mentoring, dan event akan kami kirim ke sini.\n\nMulainya cukup 3 langkah ringan (±7 menit):\n1. Catat 1 uang masuk atau keluar\n2. Pilih 1 mimpi (ada gambarnya)\n3. Kenali posisi Anda\nSetelah itu pilih mau mulai dari mana: keuangan, tim, usaha, mimpi, atau kebiasaan.\n\nLanjutkan di sini: ${SITE()}/journey\n\nSalam bertumbuh,\nTim EClub Indonesia`,
    );
    await admin.from("notification_log").insert({ user_id: userId, kind: "wa_welcome", status: ok ? "sent" : "failed" });
  } catch (e) {
    console.error("notifyWelcome", e);
  }
}
