import { isMoneyNote } from "@/lib/money-note";
import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeWa, sendWa, waConfigured } from "@/lib/whatsapp";
import { WA_FREE_COMMAND, waCreditCharge, waCreditCheck, waOutOfCredit } from "@/lib/wa-credit";
import { WA_DAILY_MAX, handleWaMessage, isWaCommand, tierOf, waAllowedTiers, waCan, waWebhookKey } from "@/lib/wa-inbox";

export const runtime = "nodejs";
export const maxDuration = 30;

const SITE = () => process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";
const ok = () => NextResponse.json({ ok: true });

function keyOk(req: Request) {
  const want = waWebhookKey();
  const got = new URL(req.url).searchParams.get("k") ?? "";
  if (!want || got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

/** Fonnte kadang mengecek alamat webhook dengan GET. */
export async function GET(req: Request) {
  return keyOk(req) ? ok() : NextResponse.json({ ok: false }, { status: 401 });
}

/**
 * Webhook pesan masuk Fonnte (atur di Fonnte > Device > Edit > Webhook).
 * Fonnte mengirim ulang bila tidak dijawab 200, jadi selalu jawab 200 setelah kunci cocok.
 */
export async function POST(req: Request) {
  if (!keyOk(req)) return NextResponse.json({ ok: false }, { status: 401 });
  const admin = createAdminClient();
  if (!admin || !waConfigured()) return ok();

  let body: Record<string, unknown> = {};
  const type = req.headers.get("content-type") ?? "";
  try {
    if (type.includes("json")) body = (await req.json()) as Record<string, unknown>;
    else body = Object.fromEntries((await req.formData()).entries());
  } catch {
    try {
      body = JSON.parse(await req.text());
    } catch {
      return ok();
    }
  }
  const str = (k: string) => (typeof body[k] === "string" || typeof body[k] === "number" ? String(body[k]) : "");
  const senderRaw = str("sender");
  const message = str("message").trim();
  const inboxId = str("inboxid") || null;
  // Abaikan pesan grup, status, dan pesan tanpa teks (gambar/stiker saja).
  if (!senderRaw || senderRaw.includes("@g.us") || str("member") || str("isgroup") === "true" || !message) return ok();
  const sender = normalizeWa(senderRaw);
  if (!sender) return ok();

  // Catat dulu (inbox_id unik = pesan yang dikirim ulang Fonnte tidak diproses dua kali). Sebelum SQL 049: tetap jalan tanpa log.
  let logId: number | null = null;
  {
    const { data, error } = await admin.from("wa_inbox").insert({ inbox_id: inboxId, sender, message: message.slice(0, 2000) }).select("id").single();
    if (error && /duplicate|unique/i.test(error.message)) return ok();
    logId = (data?.id as number | undefined) ?? null;
  }

  // Satu nomor bisa dipakai di beberapa akun (mis. suami istri, akun lama). Yang dipakai: akun yang paketnya mendapat
  // Asisten WhatsApp, lalu yang terakhir membuka EClub. Tanpa urutan ini catatan bisa masuk ke akun yang salah.
  const [{ data: profs }, tiers] = await Promise.all([
    admin.from("profiles").select("*").eq("whatsapp", sender).order("last_seen_at", { ascending: false, nullsFirst: false }).order("id").limit(10),
    waAllowedTiers(admin),
  ]);
  // Nomor yang belum dicek dengan kode (SQL 152) bisa saja milik orang lain: jangan mencatat ke akun itu.
  const usable = profs?.filter((p) => p.wa_verified_at !== null) ?? [];
  const prof = usable.find((p) => waCan({ ...p, role: null }, tiers)) ?? usable.find((p) => waCan(p, tiers)) ?? usable[0] ?? null;
  let reply: string | null;
  if (!prof && !isWaCommand(message)) {
    // Bukan perintah EClub (mis. calon member bertanya ke admin): dibiarkan untuk dibalas manusia.
    reply = null;
  } else if (!prof) {
    // Nomor belum terhubung tapi mengirim perintah: balas sekali per hari saja.
    const since = new Date(Date.now() - 20 * 3_600_000).toISOString();
    const { count } = await admin.from("wa_inbox").select("id", { count: "exact", head: true }).eq("sender", sender).is("user_id", null).not("reply", "is", null).gte("created_at", since);
    reply = count
      ? null
      : profs?.length
        ? `Halo! 👋 Nomor ini sudah tersimpan di EClub, tapi belum dicek.\n\nBuka Profil, tekan *Kirim kode*, lalu isi 4 angkanya:\n${SITE()}/profile#whatsapp`
        : `Halo! 👋 Nomor ini belum terhubung ke akun EClub.\n\nSupaya bisa mencatat lewat WhatsApp, simpan nomor ini di Profil EClub Anda:\n${SITE()}/profile\n\nBelum punya akun? Daftar gratis: ${SITE()}/daftar`;
  } else {
    const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
    const { count } = await admin.from("wa_inbox").select("id", { count: "exact", head: true }).eq("user_id", prof.id).gte("created_at", since);
    if ((count ?? 0) >= WA_DAILY_MAX) reply = null;
    // Catatan uang tanpa kata "catat" hanya untuk paket yang mendapat Asisten WhatsApp; selain itu dibiarkan untuk tim EClub.
    else if (!isWaCommand(message) && !(waCan(prof, tiers) && isMoneyNote(message))) reply = null;
    else if (!waCan(prof, tiers)) {
      // Belum termasuk paket yang mendapat Asisten WhatsApp: beri tahu sekali per hari.
      const { count: told } = await admin.from("wa_inbox").select("id", { count: "exact", head: true }).eq("user_id", prof.id).not("reply", "is", null).gte("created_at", since);
      reply = told
        ? null
        : `Halo ${((prof.full_name as string) || "Kak").split(" ")[0]} 👋 Asisten WhatsApp (catat & ringkasan pagi lewat WA) khusus member *EClub Pro AI*.\n\nLihat paketnya di sini: ${SITE()}/paket#pro-ai\n\nSementara itu, Anda tetap bisa mencatat di aplikasi: ${SITE()}/today`;
    } else {
      const tier = tierOf(prof);
      // Kredit AI: khusus Pro AI, semua perintah kecuali menu / stop pagi / mulai pagi (jumlahnya diatur di Admin > Paket).
      const charge = tier === "pro" && !WA_FREE_COMMAND.test(message) ? await waCreditCheck(admin, prof.id as string).catch(() => null) : null;
      if (charge && !charge.source) reply = waOutOfCredit(SITE());
      else {
        try {
          reply = await handleWaMessage(admin, { id: prof.id as string, name: (prof.full_name as string) ?? "", plan: tier === "free" ? "free" : "plus" }, message);
          if (reply && charge) await waCreditCharge(admin, prof.id as string, charge).catch((e) => console.error("wa kredit", e));
        } catch (e) {
          console.error("wa masuk", e);
          reply = "Maaf, ada gangguan saat mencatat. Coba lagi sebentar lagi ya 🙏";
        }
      }
    }
  }
  // Membalas orang yang menulis lebih dulu, jadi aman walau nomornya belum dicek.
  if (reply) await sendWa(sender, reply, { unverified: true });
  if (logId) await admin.from("wa_inbox").update({ user_id: prof?.id ?? null, reply: reply?.slice(0, 2000) ?? null }).eq("id", logId);
  return ok();
}
