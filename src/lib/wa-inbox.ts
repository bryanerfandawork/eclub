import { reminderBrief } from "./reminder-send";
import { followupUrl } from "./followup";
import { defaultOffsets, everyText, parseSentence } from "./reminder";
import { steadyHabits } from "./challenge";
import "server-only";
import { challengeBrief } from "./challenge-remind";
import { plainTitle, proofKindOf } from "./proof";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CATEGORIES, catList, type Book } from "./finance";
import { isMoneyNote } from "./money-note";
import { parseAmount, parseMany, sanitize } from "./fin-parse";
import type { Pocket } from "./pockets";
import { rupiah, todayJakarta } from "./format";
import { waCreditCost } from "./pro-ai";
import { isPending } from "./checklist";
import { notifyAcc } from "./team-notify";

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

const help = (paid: boolean) => `Cara mencatat lewat WhatsApp ✍️

💸 *Keuangan* (boleh tanpa kata "catat"):
jualan 350rb, bensin 20rb, makan siang 25rb

📝 *Rencana hari ini*:
rencana: telepon supplier, kirim 5 paket

✅ *Tandai selesai* (rencana & tugas Aktivitas):
selesai 1   ← nomor dari ringkasan pagi
selesai supplier   ← atau kata kuncinya
selesai   ← lihat daftar yang belum selesai

🔁 *Kebiasaan*:
centang olahraga

🙏 *Syukur*:
syukur: anak sehat, ada pelanggan baru

🚫 Tidak ada transaksi hari ini:
nihil

🔔 *Pengingat*:
ingatkan internet tiap tanggal 5 350rb

☀️ Ringkasan pagi: balas *stop pagi* untuk berhenti, *mulai pagi* untuk menyalakan lagi.

${paid ? "💳 Setiap pesan memakai Kredit AI Pro (menu & stop pagi gratis).\n\n" : ""}Ketik *menu* untuk melihat panduan ini lagi.
Panduan lengkap: https://www.eclub.co.id/panduan-wa`;

type Admin = SupabaseClient;

export const WA_FEATURE = "wa_assistant";
type Prof = { plan?: string | null; plan_expires_at?: string | null; pro_until?: string | null; role?: string | null };

/** Paket pengguna dari baris profil (service role). */
export function tierOf(p: Prof): "free" | "plus" | "pro" {
  const now = Date.now();
  const plus = p.plan === "plus" && (!p.plan_expires_at || Date.parse(p.plan_expires_at) > now);
  if (!plus) return "free";
  return p.pro_until && Date.parse(p.pro_until) > now ? "pro" : "plus";
}

/**
 * Siapa yang boleh memakai Asisten WhatsApp: diatur di Admin > Paket (fitur wa_assistant, kolom Gratis/Plus/Pro AI;
 * 0 = tidak dapat). Sebelum SQL 050: khusus Pro AI. Admin selalu boleh (untuk uji coba).
 */
export async function waAllowedTiers(admin: Admin): Promise<Set<string>> {
  const { data } = await admin.from("plan_features").select("free_limit, plus_limit, pro_limit, enforced").eq("key", WA_FEATURE).maybeSingle();
  if (!data) return new Set(["pro"]);
  if (data.enforced === false) return new Set(["free", "plus", "pro"]);
  const on = (v: unknown) => v === null || v === undefined || Number(v) > 0;
  const out = new Set<string>();
  if (on(data.free_limit)) out.add("free");
  if (on(data.plus_limit)) out.add("plus");
  if (on(data.pro_limit === undefined ? data.plus_limit : data.pro_limit)) out.add("pro");
  return out;
}
export const waCan = (p: Prof, tiers: Set<string>) => p.role === "admin" || p.role === "super_admin" || tiers.has(tierOf(p));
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
 * yang diawali kata perintah, ditambah catatan uang yang jelas ("bensin 20rb", lihat money-note.ts) untuk paket yang mendapat
 * Asisten WhatsApp. Pesan lain dibiarkan untuk dibalas manusia.
 */
const COMMAND = /^(ingatkan|ingat|menu|stop pagi|mulai pagi|catat|rencana|plan|todo|tugas|selesai|done|beres|centang|kebiasaan|syukur|bersyukur|nihil|tidak ada transaksi)\b/i;
export const isWaCommand = (text: string) => COMMAND.test(text.trim());

/** Proses satu pesan masuk. Mengembalikan teks balasan (null = bukan perintah, biarkan admin yang membalas). */
export async function handleWaMessage(admin: Admin, who: Who, raw: string): Promise<string | null> {
  const text = raw.trim().slice(0, 1000);
  const low = text.toLowerCase();
  const name = first(who.name);
  if (!isWaCommand(text)) {
    if (!isMoneyNote(text)) return null;
    // Tanpa kata "catat": periksa sekali lagi dengan kantong dan buku miliknya. Masih ragu = biarkan untuk tim EClub.
    const { pockets, books } = await finContext(admin, who.id);
    return isMoneyNote(text, pockets, books) ? keuangan(admin, who, text) : null;
  }
  if (/^menu\b/i.test(low)) {
    const { data } = await admin.from("app_settings").select("value").eq("key", "wa_credit_cost").maybeSingle();
    return `Halo ${name} 👋\n\n${help(waCreditCost({ wa_credit_cost: data?.value }) > 0)}`;
  }
  if (/^(stop|mulai) pagi\b/i.test(low)) {
    const on = /^mulai/i.test(low);
    await admin.from("profiles").update({ wa_daily: on }).eq("id", who.id);
    return on ? "☀️ Ringkasan pagi dinyalakan lagi. Sampai besok pagi!" : "👍 Ringkasan pagi dihentikan. Anda tetap bisa mencatat lewat WA kapan saja. Balas *mulai pagi* untuk menyalakan lagi.";
  }
  if (/^(ingatkan|ingat)\b/i.test(low)) return pengingat(admin, who, text);
  if (/^(syukur|bersyukur|alhamdulillah)\b/i.test(low)) return syukur(admin, who, text.replace(/^(syukur|bersyukur)\s*[:\-]?\s*/i, ""));
  if (/^(rencana|plan|todo|to do|tugas)\b/i.test(low)) return rencana(admin, who, text.replace(/^(rencana|plan|todo|to do|tugas)\s*(hari ini)?\s*[:\-]?\s*/i, ""));
  if (/^(selesai|done|beres|sudah)\b/i.test(low)) return selesai(admin, who, text.replace(/^(selesai|done|beres|sudah)\s*[:\-]?\s*/i, ""));
  if (/^(centang|kebiasaan)\b/i.test(low)) return kebiasaan(admin, who, text.replace(/^(centang|kebiasaan)\s*[:\-]?\s*/i, ""));
  if (/^(nihil|tidak ada transaksi)\b/i.test(low)) return nihil(admin, who);
  const fin = text.replace(/^catat\s*[:\-]?\s*/i, "");
  if (parseAmount(fin) > 0) return keuangan(admin, who, fin);
  return `Nominalnya belum terbaca, ${name} 🙏\nContoh: *catat makan siang 25rb, bensin 20rb*.\nKetik *menu* untuk panduan lengkap.`;
}

/** "ingatkan internet tiap tanggal 5 350rb" → menu Pengingat (SQL 118). Asisten WA = Pro AI, jadi tanpa batas jumlah. */
async function pengingat(admin: Admin, who: Who, text: string): Promise<string> {
  const p = parseSentence(text, todayJakarta());
  if (!p?.title || !p.due) return "Tulis nama dan tanggalnya, contoh:\n*ingatkan internet tiap tanggal 5 350rb*\n*ingatkan pajak motor 12 maret tiap tahun 250rb*";
  const every = p.every ?? "once";
  const { error } = await admin.from("reminders").insert({ user_id: who.id, title: p.title, amount: p.amount || null, every, every_n: p.every_n ?? 1, due_date: p.due, anchor_date: p.due, offsets: defaultOffsets(every) });
  if (error) return "Maaf, pengingat belum tersimpan. Coba lagi sebentar lagi ya.";
  const tgl = new Date(`${p.due}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `🔔 Tersimpan: *${p.title}*\n${tgl} · ${everyText(every, p.every_n ?? 1)}${p.amount ? ` · Rp${p.amount.toLocaleString("id-ID")}` : ""}\nUbah di: ${SITE()}/pengingat`;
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
  return `🙏 Tersimpan, ${first(who.name)}. Hari ini Anda sudah menulis ${all.length} hal yang disyukuri.\n\nSemoga makin banyak hal baik ✨`;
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

type Plan = { id: string; title: string; done: boolean; status?: string | null; action_date: string };
type TaskRow = { id: string; title: string; plan_date: string; due_date: string | null; status: string; workspace_id: string; created_by: string | null; assignee_id: string | null; archived?: boolean; workspaces: { name: string; archived: boolean; owner_id: string; require_proof?: boolean; solo?: boolean } | null };

/** Satu baris daftar kerja: rencana pribadi atau tugas Aktivitas. Nomor urutnya dipakai "selesai 2". */
export type OpenItem = { kind: "plan" | "task" | "item" | "followup"; id: string; title: string; date: string; late: boolean; ws?: string; wsId?: string; proof?: boolean; notify?: string[]; taskId?: string; /** Tugasnya belum dimulai: mencentang = mulai kerja. */ idle?: boolean };

/** Rencana & tugas yang belum selesai: hari ini dulu, lalu yang terlewat (paling lama di atas). Maks. 7 hari ke belakang untuk rencana pribadi. */
export async function openItems(admin: Admin, uid: string): Promise<OpenItem[]> {
  const today = todayJakarta();
  const [{ data: pl }, { data: tk }, { data: it }, { data: fu }] = await Promise.all([
    admin.from("daily_actions").select("*").eq("user_id", uid).lte("action_date", today).gte("action_date", todayJakarta(-7)).order("action_date").order("created_at"),
    admin.from("ws_tasks").select("*, workspaces(name, archived, owner_id, require_proof, solo)").eq("assignee_id", uid).eq("status", "open").lte("plan_date", today).order("plan_date").limit(40),
    // Poin checklist yang di-CC ke saya dengan deadline hari ini / lewat (SQL 028/064).
    admin.from("ws_task_items").select("*, ws_tasks(title, status, started_at, archived, workspace_id, workspaces(name, archived))").eq("assignee_id", uid).eq("done", false).lte("plan_date", today).order("plan_date").limit(20),
    // Tindak lanjut untuk saya (SQL 120): deadline hari ini / lewat, atau tanpa deadline. Error = SQL belum jalan, abaikan.
    admin.from("ws_followups").select("id, title, due_date, workspace_id, task_id, created_by, workspaces(name, archived)").eq("assignee_id", uid).eq("done", false).or(`due_date.is.null,due_date.lte.${today}`).order("due_date", { nullsFirst: false }).limit(20),
  ]);
  const plans: OpenItem[] = ((pl ?? []) as Plan[])
    .filter((p) => !p.done && p.status !== "closed")
    .map((p) => ({ kind: "plan", id: p.id, title: p.title, date: p.action_date, late: p.action_date < today }));
  const tasks: OpenItem[] = ((tk ?? []) as TaskRow[])
    .filter((t) => t.workspaces && !t.workspaces.archived && !t.archived)
    .map((t) => ({
      kind: "task",
      id: t.id,
      title: t.title,
      date: t.plan_date,
      late: t.plan_date < today || (!!t.due_date && t.due_date < today),
      ws: t.workspaces!.name,
      wsId: t.workspace_id,
      // Aktivitas bersama tim (SQL 075): selesai lewat isian "Pekerjaan Selesai" di aplikasi.
      proof: !!t.workspaces!.require_proof || !t.workspaces!.solo,
      notify: [t.created_by, t.workspaces!.owner_id].filter((x): x is string => !!x && x !== uid),
    }));
  type ItemRow = { id: string; task_id: string; title: string; plan_date: string; is_heading?: boolean; proof_kind?: string | null; outcome?: string | null; ws_tasks: { title: string; status: string; started_at?: string | null; archived?: boolean; workspace_id: string; workspaces: { name: string; archived: boolean } | null } | null };
  const points: OpenItem[] = ((it ?? []) as ItemRow[])
    .filter((i) => !i.is_heading && !i.outcome && i.ws_tasks && i.ws_tasks.status === "open" && !i.ws_tasks.archived && i.ws_tasks.workspaces && !i.ws_tasks.workspaces.archived)
    .map((i) => ({ kind: "item", id: i.id, title: `☑ ${plainTitle(i.title)} (${short(i.ws_tasks!.title, 25)})`, date: i.plan_date, late: i.plan_date < today, ws: i.ws_tasks!.workspaces!.name, wsId: i.ws_tasks!.workspace_id, taskId: i.task_id, idle: !i.ws_tasks!.started_at, proof: !!proofKindOf(i) }));
  type FuRow = { id: string; title: string; due_date: string | null; workspace_id: string; task_id: string | null; created_by: string | null; workspaces: { name: string; archived: boolean } | null };
  const nexts: OpenItem[] = ((fu ?? []) as unknown as FuRow[])
    .filter((x) => x.workspaces && !x.workspaces.archived)
    .map((x) => ({ kind: "followup", id: x.id, title: `📌 ${x.title}`, date: x.due_date ?? today, late: !!x.due_date && x.due_date < today, ws: x.workspaces!.name, wsId: x.workspace_id, taskId: x.task_id ?? undefined, notify: x.created_by && x.created_by !== uid ? [x.created_by] : [] }));
  const all = [...plans, ...tasks, ...points, ...nexts];
  return [...all.filter((x) => !x.late), ...all.filter((x) => x.late).sort((a, b) => a.date.localeCompare(b.date))].slice(0, 15);
}

const daysAgo = (d: string) => Math.max(1, Math.round((Date.parse(todayJakarta()) - Date.parse(d)) / 86_400_000));
const itemLine = (x: OpenItem, i: number) => `${i + 1}. ${x.late ? "⚠️ " : ""}${short(x.title, 55)}${x.ws ? ` _(${short(x.ws, 20)})_` : ""}${x.late ? ` _terlewat ${daysAgo(x.date)} hari_` : ""}`;

const FILLER = new Set(["yang", "yg", "tugas", "rencana", "sudah", "udah", "sdh", "dan", "di", "ke", "untuk", "itu", "ini", "tadi", "ya"]);
const words = (t: string) => t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && !FILLER.has(w));

/** Cari pekerjaan dari kata kuncinya: judul yang sama persis, lalu potongan judul, lalu semua katanya ada walau urutannya berbeda. */
export function findItems(open: OpenItem[], q: string): OpenItem[] {
  const low = q.toLowerCase().trim();
  const same = open.filter((x) => x.title.toLowerCase() === low);
  if (same.length) return same.slice(0, 1);
  const part = open.filter((x) => x.title.toLowerCase().includes(low));
  if (part.length) return part;
  const need = words(q);
  if (!need.length) return [];
  return open.filter((x) => {
    const have = words(x.title);
    return need.every((w) => have.some((h) => h === w || (w.length >= 4 && h.startsWith(w))));
  });
}

async function selesai(admin: Admin, who: Who, body: string): Promise<string> {
  const open = await openItems(admin, who.id);
  if (!open.length) return "Semua rencana sudah beres 🎉 Mau tambah? Balas *rencana: ...*";
  const q = body.toLowerCase().trim();
  const list = () => open.map(itemLine).join("\n");
  if (!q) return `Yang belum selesai:\n${list()}\n\nBalas *selesai* + nomor atau kata kuncinya, contoh: *selesai 1* atau *selesai 1 3*.`;
  let pick: OpenItem[] = [];
  if (/^semua$/.test(q)) pick = open;
  else if (/^[\d\s,]+$/.test(q)) pick = [...new Set(q.split(/[\s,]+/).map(Number))].map((n) => open[n - 1]).filter(Boolean);
  else {
    const hit = findItems(open, q);
    // Lebih dari satu yang cocok: ditanya dulu, jangan sampai yang keliru ditandai selesai.
    if (hit.length > 1) return `Ada ${hit.length} yang mirip "${short(body, 30)}". Yang mana?\n${hit.map((x) => itemLine(x, open.indexOf(x))).join("\n")}\n\nBalas *selesai* + nomornya, contoh: *selesai ${open.indexOf(hit[0]) + 1}*.`;
    pick = hit;
  }
  if (!pick.length) return `Tidak ketemu "${short(body, 30)}". Yang belum selesai:\n${list()}`;
  const done: string[] = [];
  const waiting: string[] = [];
  const needApp: OpenItem[] = [];
  const needList: OpenItem[] = [];
  const full: OpenItem[] = [];
  const plans = pick.filter((p) => p.kind === "plan");
  if (plans.length) {
    const { error } = await admin.from("daily_actions").update({ done: true }).in("id", plans.map((p) => p.id)).eq("user_id", who.id);
    if (!error) done.push(...plans.map((p) => p.title));
  }
  // Tindak lanjut (SQL 120): langsung beres, penulisnya dikabari.
  for (const x of pick.filter((p) => p.kind === "followup")) {
    const { data: upd } = await admin.from("ws_followups").update({ done: true, done_by: who.id }).eq("id", x.id).eq("assignee_id", who.id).eq("done", false).select("id").maybeSingle();
    if (!upd) continue;
    done.push(x.title);
    if (x.notify?.length)
      await admin.from("notifications").insert(x.notify.map((user_id) => ({ user_id, title: `✅ Tindak lanjut beres · ${x.ws ?? "Aktivitas"}`, body: `${first(who.name)}: ${x.title.replace(/^📌 /, "")} (lewat WhatsApp)`, url: followupUrl({ workspace_id: x.wsId!, task_id: x.taskId ?? null }) })));
  }
  // Poin wajib bukti (SQL 068): harus diisi buktinya di aplikasi.
  const needProof = pick.filter((p) => p.kind === "item" && p.proof);
  const ticks = pick.filter((p) => p.kind === "item" && !p.proof);
  // Lokasi kerja (SQL 182): poin pertama = mulai kerja, jadi harus dari aplikasi di lokasinya. Error = SQL belum jalan, abaikan.
  const needGeo: OpenItem[] = [];
  for (const ws of new Set(ticks.filter((p) => p.idle).map((p) => p.wsId!))) {
    const { data: rule } = await admin.rpc("work_geo_rule", { p_ws: ws, p_shop: null, p_user: who.id });
    if (rule) needGeo.push(...ticks.filter((p) => p.idle && p.wsId === ws));
  }
  const pts = ticks.filter((p) => !needGeo.includes(p));
  if (pts.length) {
    // Poin checklist. Tugasnya TIDAK otomatis selesai (SQL 075): bila semua poin beres, minta tekan "Pekerjaan Selesai".
    const { error } = await admin.from("ws_task_items").update({ done: true }).in("id", pts.map((p) => p.id)).eq("assignee_id", who.id);
    if (!error) {
      done.push(...pts.map((p) => p.title));
      const ids = [...new Set(pts.map((p) => p.taskId).filter((x): x is string => !!x))];
      const { data: rest } = ids.length ? await admin.from("ws_task_items").select("*").in("task_id", ids).eq("done", false) : { data: [] };
      const still = new Set(((rest ?? []) as { task_id: string; title: string; is_heading?: boolean; outcome?: string | null }[]).filter(isPending).map((i) => i.task_id));
      for (const p of pts) if (p.taskId && !still.has(p.taskId) && !full.some((x) => x.taskId === p.taskId)) full.push(p);
    }
  }
  const tks = pick.filter((p) => p.kind === "task");
  const { data: openPts } = tks.length ? await admin.from("ws_task_items").select("*").in("task_id", tks.map((t) => t.id)).eq("done", false) : { data: [] };
  const busy = new Set(((openPts ?? []) as { task_id: string; title: string; is_heading?: boolean; outcome?: string | null }[]).filter(isPending).map((i) => i.task_id));
  for (const t of tks) {
    // Aktivitas yang mewajibkan bukti selesai: harus lewat aplikasi (isi link/rangkuman hasil).
    if (t.proof) { needApp.push(t); continue; }
    // Checklist belum lengkap: centang poinnya dulu di aplikasi.
    if (busy.has(t.id)) { needList.push(t); continue; }
    const { data: upd, error } = await admin.from("ws_tasks").update({ status: "done" }).eq("id", t.id).eq("assignee_id", who.id).eq("status", "open").select("status").maybeSingle();
    if (error || !upd) continue;
    // ACC atasan (SQL 066): masuk "Menunggu ACC", atasannya yang dikabari.
    if (upd.status === "review") {
      waiting.push(t.title);
      await notifyAcc(t.id, who.id).catch(() => false);
      continue;
    }
    done.push(t.title);
    if (t.notify?.length)
      await admin.from("notifications").insert([...new Set(t.notify)].map((user_id) => ({ user_id, title: `✅ Tugas selesai · ${t.ws ?? "Aktivitas"}`, body: `${first(who.name)}: ${t.title} (lewat WhatsApp)`, url: `/tim/${t.wsId}/tugas/${t.id}` })));
  }
  // Nomor urut bergeser setiap ada yang selesai, jadi daftar terbaru selalu ikut dikirim. Tanpa ini "selesai 2"
  // sesudah "selesai 1" menandai pekerjaan yang keliru.
  const rest = done.length || waiting.length ? await openItems(admin, who.id) : [];
  const left = rest.length;
  return [
    waiting.length ? `🟡 Diajukan ke atasan untuk di-ACC: ${waiting.map((t) => short(t, 40)).join(", ")}. Nanti Anda dikabari hasilnya.` : "",
    done.length ? `✅ Selesai: ${done.map((t) => short(t, 40)).join(", ")}.${left ? ` Tinggal ${left} lagi.` : " Semua beres, hebat! 🎉"}` : "",
    needList.length ? `☑ ${needList.map((t) => short(t.title, 40)).join(", ")} masih punya checklist yang belum dicentang. Centang di aplikasi, lalu tekan Pekerjaan Selesai: ${SITE()}/tim/${needList[0].wsId}/tugas/${needList[0].id}#checklist` : "",
    needGeo.length ? `📍 ${needGeo.map((t) => short(t.title, 40)).join(", ")} perlu dimulai dari lokasi kerja. Buka di aplikasi saat sudah di tempat: ${SITE()}/tim/${needGeo[0].wsId}/tugas/${needGeo[0].taskId}` : "",
    needProof.length ? `📷 ${needProof.map((t) => short(t.title, 40)).join(", ")} wajib bukti (foto/link/catatan). Isi buktinya di aplikasi, nanti otomatis tercentang: ${SITE()}/tim/${needProof[0].wsId}/tugas/${needProof[0].taskId}?bukti=${needProof[0].id}#poin-${needProof[0].id}` : "",
    needApp.length ? `📝 ${needApp.map((t) => short(t.title, 40)).join(", ")}: tekan *Pekerjaan Selesai* di aplikasi lalu isi catatan, bukti & uang: ${SITE()}/tim/${needApp[0].wsId}/tugas/${needApp[0].id}?selesai=1#selesai` : "",
    rest.length ? `Daftar terbaru (nomornya sudah berubah):\n${rest.map(itemLine).join("\n")}` : "",
    full.length ? `☑ Semua poin ${full.map((t) => short(t.title.replace(/^☑ .*\((.*)\)$/, "$1"), 40)).join(", ")} sudah dicentang. Yang mengerjakan tinggal tekan *Pekerjaan Selesai* di aplikasi: ${SITE()}/tim/${full[0].wsId}/tugas/${full[0].taskId}?selesai=1#selesai` : "",
  ].filter(Boolean).join("\n\n") || "Maaf, belum berhasil ditandai. Coba lagi ya.";
}

/**
 * Ringkasan pagi untuk Asisten WhatsApp: daftar kerja hari ini + yang terlewat (⚠️), kebiasaan, acara,
 * lalu link penting dan cara membalas. null = tidak ada yang perlu dikirim (tetap dikirim sapaan singkat).
 */
export async function morningBrief(admin: Admin, uid: string, name: string): Promise<string> {
  const today = todayJakarta();
  const start = new Date(`${today}T00:00:00+07:00`).toISOString();
  const end = new Date(`${todayJakarta(1)}T00:00:00+07:00`).toISOString();
  const [items, { data: hb }, { data: own }, { data: gs }, tantangan, live, pengingat] = await Promise.all([
    openItems(admin, uid),
    admin.from("habits").select("*").eq("user_id", uid).eq("archived", false),
    admin.from("agenda").select("id, title, starts_at, all_day").eq("owner_id", uid).gte("starts_at", start).lt("starts_at", end),
    admin.from("agenda_guests").select("agenda_id, status").eq("user_id", uid).neq("status", "declined"),
    challengeBrief(admin, uid).catch(() => [] as string[]),
    liveChallenges(admin, uid),
    reminderBrief(admin, uid).catch(() => [] as string[]),
  ]);
  type Ag = { id: string; title: string; starts_at: string; all_day: boolean };
  let agenda = (own ?? []) as Ag[];
  const guestIds = ((gs ?? []) as { agenda_id: string }[]).map((g) => g.agenda_id).filter((id) => !agenda.some((a) => a.id === id));
  if (guestIds.length) {
    const { data } = await admin.from("agenda").select("id, title, starts_at, all_day").in("id", guestIds.slice(0, 50)).gte("starts_at", start).lt("starts_at", end);
    agenda = [...agenda, ...((data ?? []) as Ag[])];
  }
  agenda.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  // Kebiasaan milik Tantangan tampil di bagian Tantangan, tidak diulang di sini.
  const habits = steadyHabits((hb ?? []) as { id: string; name: string; emoji: string; from_challenge?: boolean }[], live);
  const todays = items.filter((x) => !x.late);
  const late = items.filter((x) => x.late);
  const jam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  const tgl = new Date(`${today}T00:00:00+07:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
  const parts: string[] = [`Selamat pagi, ${first(name)} ☀️\nIni daftar Anda untuk *${tgl}*:`];
  if (pengingat.length) parts.push(`🔔 *Pengingat*\n${pengingat.join("\n")}\nTandai selesai: ${SITE()}/pengingat`);
  if (tantangan.length) parts.push(`🎯 *Tantanganmu*\n${tantangan.join("\n")}\nIsi di sini: ${SITE()}/today`);
  if (agenda.length) parts.push(`🗓️ *Acara*\n${agenda.slice(0, 6).map((a) => `• ${a.all_day ? "Seharian" : jam(a.starts_at)} ${short(a.title, 50)}`).join("\n")}`);
  if (todays.length) parts.push(`📝 *Hari ini*\n${todays.map((x) => itemLine(x, items.indexOf(x))).join("\n")}`);
  if (late.length) parts.push(`⚠️ *Terlewat* (selesaikan, atau tutup di aplikasi kalau sudah tidak perlu)\n${late.map((x) => itemLine(x, items.indexOf(x))).join("\n")}`);
  if (!items.length) parts.push("📝 Belum ada rencana untuk hari ini. Tulis 1–3 hal terpenting dengan membalas:\n*rencana: ...*");
  if (habits.length) parts.push(`🔁 *Kebiasaan*\n${habits.slice(0, 8).map((h) => `${h.emoji} ${h.name}`).join(" · ")}`);
  parts.push(
    [
      "💬 *Cukup balas pesan ini, EClub yang mencatat:*",
      items.length ? "• *selesai 1* (pakai nomor di atas)" : "",
      "• *rencana: ...* untuk menambah rencana",
      habits.length ? `• *centang ${habits[0].name.toLowerCase()}*` : "",
      "• *catat jualan 350rb, bensin 20rb*",
      "• *syukur: ...*",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  parts.push(`🔗 Hari ini: ${SITE()}/today\n💰 Keuangan: ${SITE()}/keuangan\n✨ Mimpi: ${SITE()}/goals\n📖 Panduan: ${SITE()}/panduan-wa\n\nTidak ingin ringkasan pagi? Balas *stop pagi*.`);
  return parts.join("\n\n");
}

/** Tantangan yang belum ditutup, untuk memilah mana yang sudah jadi kebiasaan tetap. */
async function liveChallenges(admin: Admin, uid: string) {
  const { data } = await admin.from("challenges").select("habit_id, status").eq("user_id", uid).or("status.in.(active,paused),and(status.eq.done,celebrated_at.is.null)");
  return (data ?? []) as { habit_id: string | null; status: string }[];
}

async function kebiasaan(admin: Admin, who: Who, body: string): Promise<string> {
  const [{ data }, live] = await Promise.all([admin.from("habits").select("*").eq("user_id", who.id).eq("archived", false), liveChallenges(admin, who.id)]);
  const habits = (data ?? []) as { id: string; name: string; emoji: string; from_challenge?: boolean }[];
  if (!habits.length) return `Anda belum punya kebiasaan harian. Atur dulu di sini: ${SITE()}/tantangan#kebiasaan`;
  const q = body.toLowerCase().trim();
  const names = habits.map((h) => `${h.emoji} ${h.name}`).join("\n");
  if (!q) return `Kebiasaan Anda:\n${names}\n\nBalas *centang* + nama kebiasaannya, contoh: *centang ${habits[0].name.toLowerCase()}*`;
  const pick = /^semua$/.test(q) ? steadyHabits(habits, live) : habits.filter((h) => h.name.toLowerCase().includes(q) || q.includes(h.name.toLowerCase()));
  if (!pick.length) return `Tidak ketemu kebiasaan "${short(body, 30)}". Kebiasaan Anda:\n${names}`;
  const today = todayJakarta();
  const { error } = await admin.from("habit_logs").upsert(pick.map((h) => ({ habit_id: h.id, user_id: who.id, log_date: today })), { onConflict: "habit_id,log_date", ignoreDuplicates: true });
  if (error) return "Maaf, kebiasaan belum tercentang. Coba lagi ya.";
  return `🔁 Tercentang: ${pick.map((h) => `${h.emoji} ${h.name}`).join(", ")}. Mantap, satu langkah lagi untuk hari ini!`;
}

async function nihil(admin: Admin, who: Who): Promise<string> {
  const { count } = await admin.from("fin_transactions").select("id", { count: "exact", head: true }).eq("user_id", who.id).eq("tx_date", todayJakarta());
  if (count) return `Hari ini sudah ada ${count} transaksi yang tercatat, jadi laporan keuangan hari ini sudah terisi 👍`;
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
    const { data: made } = await admin.from("fin_pockets").insert({ user_id: uid, wallet: "personal", name: "Uang tunai", type: "cash" }).select("id, wallet, name, type, provider, book_id").single();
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
      skipped.push(d.kind === "in" ? `${short(d.note || "pemasukan", 30)} (diterima di uang pribadi, catat di aplikasi)` : `${short(d.note || "talangan", 30)} (talangan, catat di aplikasi)`);
      continue;
    }
    // Pindah dana, modal, pinjaman, utang-piutang: perlu pilihan kantong. Jangan sampai tersimpan sebagai pengeluaran.
    if (d.go || d.kind === "transfer") {
      skipped.push(`${short(d.note || "pindah dana", 30)} (${d.go ? "utang/piutang, talangan, atau modal" : "pindah dana, modal, atau pinjaman"}, catat di aplikasi)`);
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
