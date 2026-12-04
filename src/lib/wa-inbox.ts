import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CATEGORIES, catList, type Book } from "./finance";
import { parseAmount, parseMany, sanitize } from "./fin-parse";
import type { Pocket } from "./pockets";
import { rupiah, todayJakarta } from "./format";

/**
 * "Isi lewat WhatsApp": member membalas/mengirim pesan ke nomor EClub (Fonnte), lalu otomatis tercatat.
 * Webhook Fonnte → /api/wa/masuk?k=<kunci>. Semua penulisan memakai service role, jadi user_id selalu diisi
 * dari nomor pengirim yang cocok dengan profiles.whatsapp.
 */

const SITE = () => process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";
/** Maksimal pesan yang diproses per orang per hari (mencegah spam & biaya kirim). */
export const WA_DAILY_MAX = 40;

/** Kunci rahasia di alamat webhook, diturunkan dari FONNTE_TOKEN (tidak perlu env baru). */
export function waWebhookKey(): string | null {
  const t = process.env.FONNTE_TOKEN;
  return t ? createHash("sha256").update(`eclub-wa-in:${t}`).digest("hex").slice(0, 32) : null;
}
export function waWebhookUrl(): string | null {
  const k = waWebhookKey();
  return k ? `${SITE()}/api/wa/masuk?k=${k}` : null;
}

export const WA_HELP = `Cara mencatat lewat WhatsApp ✍️

💸 *Keuangan*:
catat jualan 350rb, bensin 20rb, makan siang 25rb

📝 *Rencana hari ini*:
rencana: telepon supplier, kirim 5 paket

✅ *Tandai selesai*:
selesai supplier

🔁 *Kebiasaan*:
centang olahraga

🙏 *Syukur*:
syukur: anak sehat, ada pelanggan baru

🚫 Tidak ada transaksi hari ini:
nihil

Ketik *menu* untuk melihat panduan ini lagi.`;

type Admin = SupabaseClient;
type Who = { id: string; name: string; plan: string | null };

const first = (n: string | null | undefined) => ((n ?? "").trim().split(/\s+/)[0] || "Kak");
const short = (t: string, n = 40) => (t.length > n ? t.slice(0, n - 1) + "…" : t);
const splitList = (t: string) =>
  t
    .split(/[,;\n]|\s+dan\s+/i)
    .map((x) => x.replace(/^[-•*\d.)\s]+/, "").trim())
    .filter(Boolean);

/**
 * Nomor EClub juga dipakai admin untuk melayani member (konfirmasi bayar, pertanyaan). Jadi bot HANYA menjawab pesan
 * yang diawali kata perintah. Pesan lain dibiarkan untuk dibalas manusia.
 */
const COMMAND = /^(menu|catat|rencana|plan|todo|tugas|selesai|done|beres|centang|kebiasaan|syukur|bersyukur|nihil|tidak ada transaksi)\b/i;
export const isWaCommand = (text: string) => COMMAND.test(text.trim());

/** Proses satu pesan masuk. Mengembalikan teks balasan (null = bukan perintah, biarkan admin yang membalas). */
export async function handleWaMessage(admin: Admin, who: Who, raw: string): Promise<string | null> {
  const text = raw.trim().slice(0, 1000);
  const low = text.toLowerCase();
  const name = first(who.name);
  if (!isWaCommand(text)) return null;
  if (/^menu\b/i.test(low)) return `Halo ${name} 👋\n\n${WA_HELP}`;
  if (/^(syukur|bersyukur|alhamdulillah)\b/i.test(low)) return syukur(admin, who, text.replace(/^(syukur|bersyukur)\s*[:\-]?\s*/i, ""));
  if (/^(rencana|plan|todo|to do|tugas)\b/i.test(low)) return rencana(admin, who, text.replace(/^(rencana|plan|todo|to do|tugas)\s*(hari ini)?\s*[:\-]?\s*/i, ""));
  if (/^(selesai|done|beres|sudah)\b/i.test(low)) return selesai(admin, who, text.replace(/^(selesai|done|beres|sudah)\s*[:\-]?\s*/i, ""));
  if (/^(centang|kebiasaan)\b/i.test(low)) return kebiasaan(admin, who, text.replace(/^(centang|kebiasaan)\s*[:\-]?\s*/i, ""));
  if (/^(nihil|tidak ada transaksi)\b/i.test(low)) return nihil(admin, who);
  const fin = text.replace(/^catat\s*[:\-]?\s*/i, "");
  if (parseAmount(fin) > 0) return keuangan(admin, who, fin);
  return `Nominalnya belum terbaca, ${name} 🙏\nContoh: *catat makan siang 25rb, bensin 20rb*.\nKetik *menu* untuk panduan lengkap.`;
}

async function syukur(admin: Admin, who: Who, body: string): Promise<string> {
  const items = splitList(body).map((x) => x.slice(0, 200));
  if (!items.length) return "Tulis hal yang disyukuri setelah kata syukur, contoh:\n*syukur: anak sehat, jualan laris*";
  const today = todayJakarta();
  const { data: cur } = await admin.from("gratitude_entries").select("id, items").eq("user_id", who.id).eq("entry_date", today).maybeSingle();
  const all = [...((cur?.items as string[] | null) ?? []), ...items].slice(0, 10);
  const { error } = cur
    ? await admin.from("gratitude_entries").update({ items: all }).eq("id", cur.id)
    : await admin.from("gratitude_entries").insert({ user_id: who.id, entry_date: today, items: all });
  if (error) return "Maaf, syukur belum tersimpan. Coba lagi sebentar lagi ya.";
  return `🙏 Tersimpan, ${first(who.name)}. Hari ini Anda sudah menulis ${all.length} hal yang disyukuri.\n\nSemoga makin berkah ✨`;
}

async function limitOf(admin: Admin, key: string, plan: string | null): Promise<number | null> {
  const { data } = await admin.from("plan_features").select("free_limit, plus_limit, enforced").eq("key", key).maybeSingle();
  if (!data || data.enforced === false) return null;
  const v = plan === "plus" ? data.plus_limit : data.free_limit;
  return v === null || v === undefined ? null : Number(v);
}

async function rencana(admin: Admin, who: Who, body: string): Promise<string> {
  const titles = splitList(body).map((x) => x.slice(0, 160));
  if (!titles.length) return "Tulis rencananya setelah kata rencana, contoh:\n*rencana: telepon supplier, kirim 5 paket*";
  const today = todayJakarta();
  const limit = await limitOf(admin, "daily_action", who.plan);
  let take = titles;
  let note = "";
  if (limit !== null) {
    const start = new Date(`${today}T00:00:00+07:00`).toISOString();
    const { count } = await admin.from("daily_actions").select("id", { count: "exact", head: true }).eq("user_id", who.id).gte("created_at", start);
    const left = Math.max(0, limit - (count ?? 0));
    if (left === 0) return `Rencana hari ini sudah mencapai batas paket Gratis (${limit}). Selesaikan dulu yang ada, atau buka lebih banyak dengan EClub Plus: ${SITE()}/paket`;
    if (titles.length > left) {
      take = titles.slice(0, left);
      note = `\n\n(${titles.length - left} rencana tidak disimpan karena batas paket Gratis ${limit}/hari.)`;
    }
  }
  const { error } = await admin.from("daily_actions").insert(take.map((title) => ({ user_id: who.id, title, action_date: today })));
  if (error) return "Maaf, rencana belum tersimpan. Coba lagi sebentar lagi ya.";
  return `📝 ${take.length} rencana hari ini tersimpan:\n${take.map((t) => `• ${short(t, 60)}`).join("\n")}${note}\n\nKalau sudah beres, balas *selesai* + kata kuncinya.`;
}

type Plan = { id: string; title: string; done: boolean; status?: string | null };

async function selesai(admin: Admin, who: Who, body: string): Promise<string> {
  const today = todayJakarta();
  const { data } = await admin.from("daily_actions").select("*").eq("user_id", who.id).lte("action_date", today).gte("action_date", todayJakarta(-7)).order("action_date", { ascending: false });
  const open = ((data ?? []) as Plan[]).filter((p) => !p.done && p.status !== "closed");
  if (!open.length) return "Semua rencana sudah beres 🎉 Mau tambah? Balas *rencana: ...*";
  const q = body.toLowerCase().trim();
  const list = () => open.slice(0, 8).map((p, i) => `${i + 1}. ${short(p.title, 50)}`).join("\n");
  if (!q) return `Rencana yang belum selesai:\n${list()}\n\nBalas *selesai* + nomor atau kata kuncinya, contoh: *selesai 1* atau *selesai semua*.`;
  let pick: Plan[] = [];
  if (/^semua$/.test(q)) pick = open;
  else if (/^[\d\s,]+$/.test(q)) pick = q.split(/[\s,]+/).map(Number).map((n) => open.slice(0, 8)[n - 1]).filter(Boolean);
  else pick = open.filter((p) => p.title.toLowerCase().includes(q)).slice(0, 1);
  if (!pick.length) return `Tidak ketemu rencana "${short(body, 30)}". Yang belum selesai:\n${list()}`;
  const { error } = await admin.from("daily_actions").update({ done: true }).in("id", pick.map((p) => p.id)).eq("user_id", who.id);
  if (error) return "Maaf, belum berhasil ditandai. Coba lagi ya.";
  const left = open.length - pick.length;
  return `✅ Selesai: ${pick.map((p) => short(p.title, 40)).join(", ")}.${left ? ` Tinggal ${left} lagi.` : " Semua beres, hebat! 🎉"}`;
}

async function kebiasaan(admin: Admin, who: Who, body: string): Promise<string> {
  const { data } = await admin.from("habits").select("id, name, emoji").eq("user_id", who.id).eq("archived", false);
  const habits = (data ?? []) as { id: string; name: string; emoji: string }[];
  if (!habits.length) return `Anda belum punya kebiasaan harian. Atur dulu di sini: ${SITE()}/rutinitas`;
  const q = body.toLowerCase().trim();
  const names = habits.map((h) => `${h.emoji} ${h.name}`).join("\n");
  if (!q) return `Kebiasaan Anda:\n${names}\n\nBalas *centang* + nama kebiasaannya, contoh: *centang ${habits[0].name.toLowerCase()}*`;
  const pick = /^semua$/.test(q) ? habits : habits.filter((h) => h.name.toLowerCase().includes(q) || q.includes(h.name.toLowerCase()));
  if (!pick.length) return `Tidak ketemu kebiasaan "${short(body, 30)}". Kebiasaan Anda:\n${names}`;
  const today = todayJakarta();
  const { error } = await admin.from("habit_logs").upsert(pick.map((h) => ({ habit_id: h.id, user_id: who.id, log_date: today })), { onConflict: "habit_id,log_date", ignoreDuplicates: true });
  if (error) return "Maaf, kebiasaan belum tercentang. Coba lagi ya.";
  return `🔁 Tercentang: ${pick.map((h) => `${h.emoji} ${h.name}`).join(", ")}. Mantap, satu langkah lagi untuk hari ini!`;
}

async function nihil(admin: Admin, who: Who): Promise<string> {
  const { error } = await admin.from("fin_checks").upsert({ user_id: who.id, check_date: todayJakarta() }, { onConflict: "user_id,check_date", ignoreDuplicates: true });
  if (error) return "Maaf, belum tersimpan. Coba lagi ya.";
  return "👍 Dicatat: hari ini tanpa transaksi. Laporan keuangan harian Anda tetap lengkap.";
}

/** Kantong & buku usaha milik sendiri (bukan buku bersama orang lain). */
async function finContext(admin: Admin, uid: string): Promise<{ pockets: Pocket[]; books: Book[] }> {
  const { data: bk } = await admin.from("fin_books").select("id, kind, name").eq("owner_id", uid).eq("archived", false).eq("kind", "business");
  const books: Book[] = ((bk ?? []) as { id: string; kind: "business"; name: string }[]).map((b) => ({ ...b, owner_id: uid, owner_name: null, role: "owner", status: "active", pocket_ids: null, owner_plus: false, workspace_id: null, members: 1, mine: true }));
  const ids = new Set(books.map((b) => b.id));
  const load = async () => {
    const { data } = await admin.from("fin_pockets").select("id, wallet, name, type, provider, book_id").in("book_id", [...ids]).eq("archived", false).order("created_at");
    return (data ?? []) as Omit<Pocket, "balance">[];
  };
  const [{ data: personal }, bookPockets] = await Promise.all([
    admin.from("fin_pockets").select("id, wallet, name, type, provider, book_id").eq("user_id", uid).is("book_id", null).eq("archived", false).order("created_at"),
    ids.size ? load() : Promise.resolve([]),
  ]);
  let own = (personal ?? []) as Omit<Pocket, "balance">[];
  if (!own.some((p) => p.wallet === "personal")) {
    const { data: made } = await admin.from("fin_pockets").insert({ user_id: uid, wallet: "personal", name: "Dompet pribadi", type: "cash" }).select("id, wallet, name, type, provider, book_id").single();
    if (made) own = [...own, made as Omit<Pocket, "balance">];
  }
  return { pockets: [...own, ...bookPockets].map((p) => ({ ...p, balance: 0, own: true })), books };
}

async function keuangan(admin: Admin, who: Who, text: string): Promise<string> {
  const { pockets, books } = await finContext(admin, who.id);
  const drafts = parseMany(text, pockets, books);
  if (!drafts.length) return "Maaf, nominalnya belum terbaca. Contoh: *makan siang 25rb* atau *jualan 350rb*.";
  const saved: string[] = [];
  const skipped: string[] = [];
  let guessed = false;
  for (const d of drafts) {
    // Talangan (biaya usaha dibayar uang pribadi) perlu pilihan kantong: catat lewat aplikasi.
    if (d.pay_personal) {
      skipped.push(`${short(d.note || "talangan", 30)} (talangan, catat di aplikasi)`);
      continue;
    }
    const s = sanitize({ ...d, book_id: d.book_choices?.length ? null : d.book_id }, pockets, books);
    if (!s || (s.kind !== "in" && s.kind !== "out")) continue;
    if (d.kind_sure === false) guessed = true;
    const row: Record<string, unknown> = { user_id: who.id, kind: s.kind, wallet: s.wallet, category: s.category, amount: s.amount, note: s.note || null, pocket_id: s.pocket_id, tx_date: s.date, source: "chat" };
    let { error } = await admin.from("fin_transactions").insert(row);
    if (error && /source/i.test(error.message)) {
      delete row.source;
      ({ error } = await admin.from("fin_transactions").insert(row));
    }
    if (error) {
      skipped.push(short(s.note || rupiah(s.amount), 30));
      continue;
    }
    const cat = catList(s.wallet, s.kind).find((c) => c.key === s.category) ?? CATEGORIES[s.wallet][s.kind].find((c) => c.key === s.category);
    const pocket = pockets.find((p) => p.id === s.pocket_id);
    saved.push(`${s.kind === "in" ? "⬆️ Masuk" : "⬇️ Keluar"} ${rupiah(s.amount)} · ${cat?.emoji ?? ""} ${cat?.label ?? s.category}${s.note ? ` · ${short(s.note, 30)}` : ""}${pocket ? ` (${pocket.name})` : ""}`);
  }
  if (!saved.length) return `Maaf, belum ada yang tersimpan.${skipped.length ? `\n${skipped.map((x) => `• ${x}`).join("\n")}` : ""}\n\nCoba tulis seperti: *bensin 20rb*.`;
  return [
    `💸 ${saved.length} catatan tersimpan:`,
    saved.map((x) => `• ${x}`).join("\n"),
    skipped.length ? `\nBelum tersimpan:\n${skipped.map((x) => `• ${x}`).join("\n")}` : "",
    guessed ? "\nAda yang saya tebak masuk/keluarnya. Kalau keliru, ubah di Riwayat." : "",
    `\nUbah atau hapus: ${SITE()}/keuangan`,
  ]
    .filter(Boolean)
    .join("\n");
}
