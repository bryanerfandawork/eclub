import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import ExcelJS from "exceljs";
import { driveSecret as secret } from "./drive-eclub";
import { googleDriveClientId } from "./plans";
import { collectBackup, collectNames } from "./backup-collect";
import { BACKUP_FORMAT, PART_KEYS, freqDays, referencedUsers, type BackupDump, type BackupFreq, type BackupPartKey } from "./backup-spec";
import { runBackup, type ProofRow } from "./backup-run";
import { notifyMember } from "./member-notify";

/**
 * Auto backup (Plus/Pro AI) + aturan simpan data (SQL 108). Dipanggil /api/cron/backup
 * setiap 20 menit pukul 01.00-05.40 WIB, saat aplikasi sepi. Setiap panggilan dibatasi waktu.
 */

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.eclub.co.id";
export const driveSecret = secret;
/** Tambahkan di Google Cloud > OAuth client > Authorized redirect URIs. */
export const backupRedirectUri = () => `${SITE.replace(/\/$/, "")}/api/backup/google/callback`;

type Db = SupabaseClient;
type Settings = Record<string, unknown>;

const flag = (s: Settings, k: string, d = false) => (s[k] === undefined ? d : s[k] === true || s[k] === "true");
const numSetting = (s: Settings, k: string, d: number) => {
  const n = Number(typeof s[k] === "string" ? (s[k] as string).replace(/"/g, "") : s[k]);
  return Number.isFinite(n) && n > 0 ? n : d;
};
const isPaid = (p: { plan: string | null; plan_expires_at: string | null; role: string | null }) =>
  ["admin", "super_admin", "mentor"].includes(p.role ?? "") || (p.plan === "plus" && (!p.plan_expires_at || new Date(p.plan_expires_at) > new Date()));

async function memberToken(db: Db, uid: string, clientId: string): Promise<string | null> {
  const { data } = await db.from("backup_tokens").select("refresh_token").eq("user_id", uid).maybeSingle();
  const refresh = data?.refresh_token as string | undefined;
  if (!refresh || !secret()) return null;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: secret(), refresh_token: refresh, grant_type: "refresh_token" }),
    cache: "no-store",
  }).catch(() => null);
  if (!r?.ok) {
    const j = (await r?.json().catch(() => ({}))) as { error?: string } | undefined;
    // Izin dicabut member dari akun Google: hapus supaya tidak dicoba terus.
    if (j?.error === "invalid_grant") await db.from("backup_tokens").delete().eq("user_id", uid);
    return null;
  }
  return ((await r.json()) as { access_token: string }).access_token;
}

/** Data backup lengkap satu member (dipakai auto backup). */
export async function buildDump(db: Db, uid: string, parts: BackupPartKey[]): Promise<BackupDump> {
  const [{ tables }, { data: prof }] = await Promise.all([collectBackup(db, uid, parts), db.from("profiles").select("full_name").eq("id", uid).maybeSingle()]);
  const names = await collectNames(db, referencedUsers(tables));
  return { format: BACKUP_FORMAT, app: "EClub", user_id: uid, user_name: (prof?.full_name as string | null) ?? null, created_at: new Date().toISOString(), parts, tables, names };
}

/** Jalankan auto backup yang sudah waktunya. */
export async function runDueBackups(db: Db, settings: Settings, until: number): Promise<{ done: number; failed: number }> {
  const clientId = googleDriveClientId(settings);
  if (!clientId || !secret()) return { done: 0, failed: 0 };
  const apiKey = String(settings.google_api_key ?? "").trim();
  const { data: due, error } = await db.from("backup_settings").select("user_id, parts, freq, custom_days").neq("freq", "off").lte("next_at", new Date().toISOString()).order("next_at").limit(8);
  if (error) return { done: 0, failed: 0 };
  let done = 0;
  let failed = 0;
  for (const s of due ?? []) {
    if (Date.now() > until - 20_000) break;
    const uid = s.user_id as string;
    const freq = s.freq as BackupFreq;
    const days = freqDays(freq, s.custom_days as number) ?? 7;
    const { data: prof } = await db.from("profiles").select("plan, plan_expires_at, role").eq("id", uid).maybeSingle();
    if (!prof || !isPaid(prof)) {
      await db.from("backup_settings").update({ freq: "off", next_at: null, last_error: "Backup otomatis berhenti karena langganan Plus berakhir. Backup manual tetap gratis." }).eq("user_id", uid);
      await notifyMember(db, uid, { key: "backup_auto_off", ref: new Date().toISOString().slice(0, 7), title: "Backup otomatis berhenti", body: "Langganan Plus Anda berakhir, jadi backup otomatis ke Google Drive berhenti. Backup manual tetap bisa kapan saja, gratis.", url: "/backup", channels: ["bell", "push"] });
      continue;
    }
    const t = await memberToken(db, uid, clientId);
    if (!t) {
      await db.from("backup_settings").update({ next_at: new Date(Date.now() + 86400_000).toISOString(), last_error: "Izin Google Drive terputus. Buka Backup & Restore lalu tekan Hubungkan Google Drive." }).eq("user_id", uid);
      await notifyMember(db, uid, { key: "backup_auto_token", ref: new Date().toISOString().slice(0, 10), title: "Backup otomatis butuh izin Google lagi", body: "Sambungan Google Drive untuk backup otomatis terputus. Tekan Hubungkan lagi supaya data Anda tetap aman.", url: "/backup#otomatis", channels: ["bell", "push"] });
      failed++;
      continue;
    }
    const parts = ((s.parts as string[] | null) ?? PART_KEYS).filter((p): p is BackupPartKey => (PART_KEYS as string[]).includes(p));
    try {
      const dump = await buildDump(db, uid, parts);
      const res = await runBackup(ExcelJS, t, dump, "auto", {
        maxProofs: 25,
        fetchProof: async (p: ProofRow) => {
          const r = await fetch(`https://www.googleapis.com/drive/v3/files/${p.drive_id}?alt=media${apiKey ? `&key=${encodeURIComponent(apiKey)}` : ""}`, { cache: "no-store" });
          if (!r.ok) throw new Error("unduh");
          if (Number(r.headers.get("content-length") ?? 0) > 25 * 1024 * 1024) throw new Error("besar");
          return r.blob();
        },
        markProof: async (p, url, folder) => {
          await db.from("proof_files").update({ backed_up_at: new Date().toISOString(), backed_up_by: uid, backup_url: url, backup_folder_url: folder }).eq("id", p.id).eq("owner_id", uid);
        },
      });
      const now = new Date().toISOString();
      await db.from("backup_runs").insert({ user_id: uid, mode: "auto", parts, folder_url: res.folderUrl, rows_count: res.rows, files_count: res.files, proofs_count: res.proofsCopied, status: res.proofsFailed ? "partial" : "ok", error: res.proofsFailed ? `${res.proofsFailed} file bukti gagal disalin` : null });
      await db.from("backup_settings").update({ last_at: now, last_mode: "auto", last_folder_url: res.folderUrl, last_rows: res.rows, last_files: res.files, last_error: null, next_at: new Date(Date.now() + days * 86400_000).toISOString() }).eq("user_id", uid);
      done++;
    } catch (e) {
      const msg = e instanceof Error ? e.message.slice(0, 200) : "Backup gagal.";
      await db.from("backup_runs").insert({ user_id: uid, mode: "auto", parts, status: "failed", error: msg });
      await db.from("backup_settings").update({ last_error: msg, next_at: new Date(Date.now() + 86400_000).toISOString() }).eq("user_id", uid);
      failed++;
    }
  }
  return { done, failed };
}

/* ----------------------------------------------------------------------------------------
 * Aturan simpan data (Ridha, 21 Des 2026). Akun TIDAK dihapus, hanya data lama:
 * - Akun tanpa langganan aktif (Gratis / langganan berhenti): catatan lebih dari 6 bulan
 *   dihapus setiap tanggal 1, setelah peringatan (30, 7, 1 hari sebelumnya = masa tenggang 1 bulan).
 * - Akun yang tidak membuka EClub 12 bulan: akunnya dihapus (email 30 & 7 hari sebelumnya).
 * Semuanya MATI sampai Admin menyalakan di Admin > Paket > Backup & Simpan Data.
 * -------------------------------------------------------------------------------------- */

const ymd = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const addMonths = (iso: string, m: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + m);
  return d.toISOString().slice(0, 10);
};
const dayText = (iso: string) => new Date(`${iso}T05:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400_000);

/** Jadwal pembersihan berikutnya: tanggal 1 bulan depan (atau hari ini bila tanggal 1). Catatan sebelum `cutoff` dihapus. */
export function nextCleanup(settings: Settings, today = ymd(new Date())) {
  const months = numSetting(settings, "retention_months", 6);
  const graceMonths = Math.max(1, Math.round(numSetting(settings, "retention_grace_days", 30) / 30));
  const purgeOn = today.endsWith("-01") ? today : addMonths(`${today.slice(0, 7)}-01`, 1);
  return { purgeOn, cutoff: addMonths(purgeOn, -(months + graceMonths)), months, daysLeft: daysBetween(today, purgeOn) };
}

export const notifyDays = (s: Settings) =>
  String(s.notify_days ?? "30,7,1")
    .replace(/"/g, "")
    .split(/[,\s]+/)
    .map(Number)
    .filter((n) => n > 0 && n <= 60);

/** Pengingat + pembersihan data lama untuk akun tanpa langganan. Dibatasi per panggilan. */
export async function runRetention(db: Db, settings: Settings, until: number) {
  const out = { warned: 0, purged: 0, subWarned: 0, accWarned: 0, accDeleted: 0 };
  const today = ymd(new Date());
  const days = notifyDays(settings);

  // A. Langganan akan berakhir (email + lonceng + HP; WA sudah dikirim cron pagi).
  for (const d of days) {
    if (Date.now() > until - 15_000) return out;
    const day = addMonths(today, 0);
    const target = new Date(Date.parse(`${day}T00:00:00+07:00`) + d * 86400_000);
    const from = target.toISOString();
    const to = new Date(target.getTime() + 86400_000).toISOString();
    const { data: subs } = await db.from("profiles").select("id, full_name, plan_expires_at, trial_ends_at").eq("plan", "plus").gte("plan_expires_at", from).lt("plan_expires_at", to).limit(300);
    for (const p of subs ?? []) {
      if (Date.now() > until - 15_000) return out;
      const trial = !!p.trial_ends_at && p.trial_ends_at === p.plan_expires_at;
      const sent = await notifyMember(db, p.id as string, {
        key: "sub_end",
        ref: `${(p.plan_expires_at as string).slice(0, 10)}-${d}`,
        title: trial ? `Trial Plus berakhir ${d === 1 ? "besok" : `${d} hari lagi`}` : `Langganan Plus berakhir ${d === 1 ? "besok" : `${d} hari lagi`}`,
        body: `${trial ? "Trial Plus" : "EClub Plus"} Anda berakhir ${dayText(ymd(new Date(p.plan_expires_at as string)))}. Perpanjang supaya backup otomatis, Aktivitas tim, laporan & semua fitur Plus tetap jalan. Tanpa langganan, catatan lebih dari 6 bulan akan dihapus (backup manual tetap gratis).`,
        url: "/paket",
        cta: "Perpanjang sekarang",
        channels: ["bell", "push", "email"],
      });
      if (sent) out.subWarned++;
    }
  }

  // B. Data lama akun tanpa langganan.
  if (flag(settings, "retention_enabled")) {
    const { purgeOn, cutoff, months, daysLeft } = nextCleanup(settings, today);
    const purgeToday = daysLeft === 0;
    if (purgeToday || days.includes(daysLeft)) {
      // Kandidat: akun yang dibuat sebelum batas (yang lebih baru belum punya data lama).
      const { data: logs } = await db.from("retention_log").select("user_id").eq("kind", purgeToday ? "data_purge" : "data_warn").eq("ref", purgeToday ? purgeOn : `${purgeOn}-${daysLeft}`).limit(20000);
      const skip = new Set((logs ?? []).map((l) => l.user_id as string));
      for (let page = 0; page < 20; page++) {
        const { data: users } = await db.from("profiles").select("id, plan, plan_expires_at, role").lt("created_at", `${cutoff}T00:00:00+07:00`).order("created_at").range(page * 500, page * 500 + 499);
        if (!users?.length) break;
        for (const u of users) {
          if (Date.now() > until - 12_000) return out;
          if (skip.has(u.id as string) || isPaid(u)) continue;
          const uid = u.id as string;
          const { data: n } = await db.rpc("retention_old_count", { p_user: uid, p_cutoff: cutoff });
          const count = Number(n ?? 0);
          if (purgeToday) {
            await db.from("retention_log").insert({ user_id: uid, kind: "data_purge", ref: purgeOn, detail: { cutoff, count } });
            if (!count) continue;
            const { data: res, error } = await db.rpc("retention_purge_old", { p_user: uid, p_cutoff: cutoff });
            if (error) {
              console.error("[retensi] gagal", uid, error.message);
              continue;
            }
            await db.from("retention_log").update({ detail: { cutoff, count, res } }).eq("user_id", uid).eq("kind", "data_purge").eq("ref", purgeOn);
            await notifyMember(db, uid, { key: "data_purged", ref: purgeOn, title: "Catatan lama sudah dibersihkan", body: `Catatan sebelum ${dayText(cutoff)} sudah dihapus supaya EClub tetap ringan. Saldo kantong Anda tetap sama. Kalau sudah backup, semuanya masih ada di Google Drive Anda dan bisa dipulihkan.`, url: "/backup", channels: ["bell", "push"] });
            out.purged++;
          } else {
            await db.from("retention_log").insert({ user_id: uid, kind: "data_warn", ref: `${purgeOn}-${daysLeft}`, detail: { cutoff, count } });
            if (!count) continue;
            await notifyMember(db, uid, {
              key: "data_warn",
              ref: `${purgeOn}-${daysLeft}`,
              title: daysLeft === 1 ? "Besok catatan lama dihapus. Backup sekarang" : `${daysLeft} hari lagi catatan lama dihapus`,
              body: `Ada ${count.toLocaleString("id-ID")} catatan yang umurnya lebih dari ${months} bulan (sebelum ${dayText(cutoff)}). Catatan itu akan dihapus ${dayText(purgeOn)} supaya EClub tetap ringan. Backup dulu ke Google Drive Anda (gratis, 1 tekan), atau berlangganan Plus supaya semua catatan tetap tersimpan.`,
              url: "/backup",
              cta: "Backup sekarang",
              channels: ["bell", "push", "email", "wa"],
            });
            out.warned++;
          }
        }
        if (users.length < 500) break;
      }
    }
  }

  // C. Akun tidak aktif 12 bulan.
  if (flag(settings, "account_delete_enabled")) {
    const months = numSetting(settings, "account_inactive_months", 12);
    const limitDate = addMonths(today, -months);
    // Peringatan 30 & 7 hari sebelum.
    for (const before of [30, 7, 0]) {
      if (Date.now() > until - 12_000) return out;
      const edge = addMonths(addMonths(today, -months), 0);
      const lastSeenBefore = new Date(Date.parse(`${edge}T00:00:00+07:00`) + before * 86400_000).toISOString();
      const { data: users } = await db.from("profiles").select("id, plan, plan_expires_at, role, last_seen_at, created_at").or(`last_seen_at.lt.${lastSeenBefore},and(last_seen_at.is.null,created_at.lt.${lastSeenBefore})`).limit(200);
      for (const u of users ?? []) {
        if (Date.now() > until - 12_000) return out;
        if (isPaid(u)) continue;
        const uid = u.id as string;
        const seen = (u.last_seen_at as string | null) ?? (u.created_at as string);
        const { data: au } = await db.auth.admin.getUserById(uid);
        const lastSign = au?.user?.last_sign_in_at ?? null;
        const last = [seen, lastSign].filter(Boolean).sort().pop() as string;
        const delOn = addMonths(ymd(new Date(last)), months);
        const left = daysBetween(today, delOn);
        if (before === 0) {
          if (left > 0 || ymd(new Date(last)) > limitDate) continue;
          if (await busyOwner(db, uid)) continue;
          const { data: warned } = await db.from("retention_log").select("id").eq("user_id", uid).eq("kind", "account_warn").limit(1);
          if (!warned?.length) continue; // belum pernah diberi peringatan: jangan hapus
          const email = au?.user?.email;
          const { error } = await db.auth.admin.deleteUser(uid);
          if (error) {
            console.error("[akun] gagal hapus", uid, error.message);
            continue;
          }
          out.accDeleted++;
          if (email) await (await import("./email")).sendEmail(email, "Akun EClub Anda sudah dihapus", accountMail("Akun EClub Anda sudah dihapus", `Karena akun Anda tidak dibuka selama ${months} bulan, akun dan datanya sudah kami hapus supaya EClub tetap ringan untuk semua member. Anda selalu bisa mendaftar lagi kapan saja, dan memulihkan data dari backup di Google Drive Anda (kalau pernah backup).`, `${SITE}/daftar`, "Daftar lagi"));
        } else if (left === before) {
          const sent = await notifyMember(db, uid, {
            key: "account_warn",
            ref: `${delOn}-${before}`,
            title: `Akun EClub akan dihapus ${before} hari lagi`,
            body: `Akun Anda belum dibuka sejak ${dayText(ymd(new Date(last)))}. Supaya EClub tetap ringan, akun yang tidak dibuka ${months} bulan akan dihapus pada ${dayText(delOn)}. Cukup masuk sekali untuk membatalkannya, dan backup data Anda ke Google Drive (gratis).`,
            url: "/backup",
            cta: "Masuk & backup data",
            channels: ["email", "wa", "bell"],
          });
          if (sent) out.accWarned++;
        }
      }
    }
  }
  return out;
}

/** Jangan hapus akun yang masih dipakai orang lain (aktivitas/buku/bisnis dengan anggota lain). */
async function busyOwner(db: Db, uid: string) {
  const [{ data: ws }, { data: books }, { count: shops }] = await Promise.all([
    db.from("workspaces").select("id").eq("owner_id", uid).limit(200),
    db.from("fin_books").select("id").eq("owner_id", uid).limit(200),
    db.from("shops").select("id", { count: "exact", head: true }).eq("owner_id", uid),
  ]);
  if ((shops ?? 0) > 0) return true;
  const wsIds = (ws ?? []).map((w) => w.id as string);
  if (wsIds.length) {
    const { count } = await db.from("workspace_members").select("user_id", { count: "exact", head: true }).in("workspace_id", wsIds).neq("user_id", uid);
    if ((count ?? 0) > 0) return true;
  }
  const bookIds = (books ?? []).map((b) => b.id as string);
  if (bookIds.length) {
    const { count } = await db.from("fin_book_members").select("user_id", { count: "exact", head: true }).in("book_id", bookIds).neq("user_id", uid);
    if ((count ?? 0) > 0) return true;
  }
  return false;
}

function accountMail(title: string, text: string, href: string, label: string) {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  return `<!doctype html><html lang="id"><body style="font-family:Arial,sans-serif;background:#f6f1ec;padding:24px;color:#2b1d1a"><div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;overflow:hidden"><div style="background:#8B2220;color:#fff;padding:20px 24px;font-weight:800;font-size:20px">EClub</div><div style="padding:24px"><h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1><p style="line-height:1.7;color:#4a3a35">${esc(text)}</p><p><a href="${href}" style="display:inline-block;background:#8B2220;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:700">${esc(label)}</a></p></div></div></body></html>`;
}
