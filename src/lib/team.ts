import "server-only";
import { kindText, pointsText, type PointOutcome, type UnfinishedReport } from "./unfinished";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getAccount, getFeatures, isAdmin } from "./plans";
import type { WsKind } from "./activity";
import type { RepeatRule } from "./repeat";
import { isHead, isPending } from "./checklist";
export { levelName, wsIcon, wsKindLabel } from "./activity";

export type WsRole = "owner" | "admin" | "member";
export type Workspace = {
  id: string;
  owner_id: string;
  name: string;
  kind: WsKind;
  description: string | null;
  end_date: string | null;
  invite_code: string;
  archived: boolean;
  created_at: string;
  /** SQL 028: wajib isi bukti saat menandai selesai. */
  require_proof?: boolean;
  /** SQL 038: ikon & jenis aktivitas. */
  icon?: string | null;
  act_type?: string | null;
  kind_label?: string | null;
  level_label?: string | null;
  /** SQL 066: ACC atasan. off = mati, all = semua tugas, some = tugas yang dicentang saja. */
  approval?: "off" | "all" | "some";
  approvers?: string[];
  approval_parent?: boolean;
  /** SQL 074: Aktivitas sendiri (pribadi, tanpa tim). */
  solo?: boolean;
  dream_id?: string | null;
  /** SQL 076: tugas selesai pindah ke Arsip otomatis. next = besoknya, now = langsung, off = manual. */
  auto_archive?: "next" | "now" | "off";
  /** SQL 097: timer yang berjalan terus diingatkan ke HP setelah sekian jam (0 = mati). */
  timer_alert_hours?: number;
  /** SQL 077: tugas rutin yang belum beres masih boleh diselesaikan berapa hari (-1 = tanpa batas). */
  late_days?: number;
  /** SQL 137: jam kerja. task = Mulai kerjakan per tugas (bawaan), shift = dari Mulai shift, none = tanpa jam kerja. */
  work_mode?: "task" | "shift" | "none";
};
/** Tugas di aktivitas ini perlu "Mulai kerjakan" + timer? (SQL 137: hanya mode per tugas.) */
export const usesTaskTimer = (ws?: { work_mode?: string | null; solo?: boolean } | null) => !ws?.solo && (ws?.work_mode ?? "task") === "task";
export type MyWorkspace = Workspace & { role: WsRole; open: number; mine: number; late: number };
export type Person = { user_id: string; full_name: string | null; username: string | null; role: WsRole; status: "invited" | "active"; joined_at: string | null; /** Plus aktif (SQL 027). */ plus?: boolean };
export type TeamTask = {
  id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  assignee_id: string | null;
  created_by: string | null;
  plan_date: string;
  due_date: string | null;
  /** "review" = Menunggu ACC atasan (SQL 066). */
  status: "open" | "done" | "closed" | "review";
  followups: number;
  done_at: string | null;
  created_at: string;
  updated_at: string;
  /** Kolom SQL 025 (opsional supaya tetap jalan sebelum SQL dijalankan). */
  section_id?: string | null;
  goal_id?: string | null;
  important?: boolean;
  archived?: boolean;
  result_state?: "saved" | "skipped" | null;
  /** Uang dari tugas (SQL 070): none = "Tidak ada", recorded = sudah dicatat ke buku. */
  fin_state?: "none" | "recorded" | null;
  result_amount?: number | null;
  /** Kolom SQL 026. */
  started_at?: string | null;
  /** Siapa yang mulai mengerjakan (SQL 073). */
  started_by?: string | null;
  repeat?: "daily" | "weekly" | "monthly" | null;
  /** Kolom SQL 028: rekan yang ikut mengerjakan, bukti selesai. */
  helpers?: string[];
  proof_link?: string | null;
  proof_note?: string | null;
  /** Kolom SQL 052: Pengelola minta izin hapus ke pemilik. */
  delete_requested_by?: string | null;
  delete_requested_at?: string | null;
  /** Kolom SQL 054: tugas ini dibuat otomatis dari aturan Tugas Rutin. */
  repeat_id?: string | null;
  repeat_date?: string | null;
  /** SQL 066: ACC atasan. */
  need_approval?: boolean;
  /** SQL 076: dikembalikan dari arsip (tidak diarsip otomatis lagi) + total waktu pengerjaan (detik). */
  archive_hold?: boolean;
  archived_at?: string | null;
  work_seconds?: number;
  review_at?: string | null;
  submitted_by?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  /** SQL 075: atasan mengubah catatan/bukti sebelum ACC. */
  acc_edited_at?: string | null;
  review_count?: number;
  /** SQL 077: tugas rutin tepat waktu / selesai terlambat / diterima atasan / terlewat + batas menyelesaikan. */
  late_state?: "ontime" | "late" | "accepted" | "missed" | null;
  late_until?: string | null;
  late_asked_at?: string | null;
  /** SQL 125: kartu lanjutan dari kartu mana. */
  continues_id?: string | null;
  /** Diisi getMyTeamTasks untuk tugas rutin yang lewat harinya: poin checklist yang belum dicentang. */
  items_left?: number;
};
/** Saya penanggung jawab atau ikut mengerjakan tugas ini? */
export const onTask = (t: Pick<TeamTask, "assignee_id" | "helpers">, uid: string) => t.assignee_id === uid || (t.helpers ?? []).includes(uid);
export type TaskItem = {
  id: string;
  task_id: string;
  title: string;
  done: boolean;
  sort: number;
  /** SQL 028: di-CC ke orang lain. */
  assignee_id?: string | null;
  /** Deadline poin (SQL 028; sejak SQL 065 boleh tanpa CC). */
  plan_date?: string | null;
  done_at?: string | null;
  /** SQL 065: judul grup checklist. */
  is_heading?: boolean | null;
  /** SQL 068: wajib bukti (foto/video/dokumen/link/catatan/angka/lokasi) + isinya. */
  proof_kind?: string | null;
  proof_value?: string | null;
  proof_at?: string | null;
  proof_by?: string | null;
  /** SQL 125: status poin yang tidak dicentang (dilanjut, dititipkan, tidak dikerjakan, ada kendala). */
  outcome?: PointOutcome | null;
  outcome_note?: string | null;
  outcome_date?: string | null;
  /** Kartu tujuan poin yang dilanjut / dititipkan. */
  outcome_task?: string | null;
  /** Sisa dari tanggal berapa, dan sudah ditunda berapa kali. */
  carried_from?: string | null;
  carry_count?: number | null;
  /** Titipan di tugas rutin: hanya untuk jadwal ini. */
  extra?: boolean | null;
};
export type TeamMessage = { id: string; user_id: string; body: string; created_at: string };
/** Kolom papan: Belum mulai → Dikerjakan → Selesai. */
export const boardCol = (t: Pick<TeamTask, "status" | "started_at">) => (t.status === "done" || t.status === "review" ? "done" : t.status === "closed" ? "closed" : t.started_at ? "doing" : "todo");
export type Section = { id: string; name: string; sort: number; delete_requested_by?: string | null; /** SQL 066: atasan khusus tahapan ini. */ approver_id?: string | null };
export type Goal = { id: string; title: string; target_value: number | null; current_value: number; unit: string | null; due_date: string | null; status: "active" | "achieved" | "dropped"; delete_requested_by?: string | null; /** SQL 059: bagian dari target aktivitas induk. */ parent_goal_id?: string | null };

/** Perlu tindakan: belum selesai padahal jadwal atau tenggatnya sudah lewat. */
export const isLate = (t: Pick<TeamTask, "status" | "plan_date" | "due_date">, today: string) => t.status === "open" && (t.plan_date < today || (!!t.due_date && t.due_date < today));
export const jktDay = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) : "");
/** Urutan tampil: penting dulu, lalu tanggal. */
/**
 * Atasan sudah memutuskan (Dikembalikan / Minta lengkapi) dan orangnya masih diberi waktu memperbaiki.
 * Selama itu tugasnya tidak muncul lagi di daftar "butuh perhatian" atasan (14 Des 2026, Ridha).
 * Tugas rutin: sampai batas waktunya (late_until). Tugas biasa: 2 hari sejak dikembalikan.
 */
export function waitingFix(
  t: Pick<TeamTask, "status" | "review_count" | "review_note" | "reviewed_at" | "repeat_id" | "late_until">,
  today: string,
): boolean {
  if (t.status !== "open" || !(t.review_count ?? 0) || !t.review_note || !t.reviewed_at) return false;
  if (t.repeat_id) return !t.late_until || t.late_until >= today;
  const back = new Date(`${today}T00:00:00+07:00`).getTime() - 86_400_000;
  return new Date(t.reviewed_at).getTime() >= back;
}
export const byPriority = (a: TeamTask, b: TeamTask) => Number(!!b.important) - Number(!!a.important) || a.plan_date.localeCompare(b.plan_date) || a.created_at.localeCompare(b.created_at);
export type TaskComment = { id: string; task_id: string; user_id: string; body: string; created_at: string };
export type Invite = { workspace_id: string; name: string; kind: string; inviter: string; created_at: string; icon?: string | null; kind_label?: string | null };
export type Notice = {
  id: string;
  title: string;
  body: string | null;
  url: string | null;
  read_at: string | null;
  created_at: string;
  /** Pemberitahuan serupa (judul + tujuan sama) digabung jadi satu baris; ids = semua yang digabung. */
  ids?: string[];
  count?: number;
};

/** Kunci "serupa": judul + halaman tujuan sama. */
export const noticeKey = (n: Pick<Notice, "title" | "url">) => `${n.title.trim()}|${n.url ?? ""}`;

export const ROLE_LABEL: Record<WsRole, string> = { owner: "Pemilik", admin: "Pengelola", member: "Anggota" };
export const canManage = (r?: WsRole | null) => r === "owner" || r === "admin";

export type TeamState = {
  ready: boolean;
  username: string | null;
  simple: boolean;
  workspaces: number;
  invites: number;
  unread: number;
};

const EMPTY: TeamState = { ready: false, username: null, simple: false, workspaces: 0, invites: 0, unread: 0 };

/**
 * Status tim untuk menu & dashboard. Dibuat tahan banting: kalau SQL 024 belum dijalankan, semua kosong
 * dan aplikasi tetap berjalan seperti biasa.
 */
export const getTeamState = cache(async (): Promise<TeamState> => {
  if (isDemoMode) return EMPTY;
  const { user, ext } = await getMe();
  if (!user) return EMPTY;
  const supabase = await createClient();
  const [prof, mem, unread, dreams] = await Promise.all([
    ext ? { data: ext, error: null } : supabase.from("profiles").select("username, signup_source").eq("id", user.id).maybeSingle(),
    supabase.from("workspace_members").select("status").eq("user_id", user.id),
    supabase.from("notifications").select("title, url").eq("user_id", user.id).is("read_at", null).limit(1000),
    supabase.from("dreams").select("id", { count: "exact", head: true }).neq("category", "Dana darurat"),
  ]);
  if (prof.error || mem.error) return EMPTY;
  const rows = (mem.data ?? []) as { status: string }[];
  const active = rows.filter((r) => r.status === "active").length;
  const source = (prof.data as { signup_source?: string | null } | null)?.signup_source ?? null;
  return {
    ready: true,
    username: (prof.data as { username?: string | null } | null)?.username ?? null,
    // Member yang masuk karena undangan tim dan belum menyusun mimpi: tampilan sederhana dulu.
    simple: source === "invite" && (dreams.count ?? 0) === 0,
    workspaces: active,
    invites: rows.length - active,
    // Angka lonceng menghitung yang serupa sekali saja (sama seperti daftarnya).
    unread: unread.error ? 0 : new Set(((unread.data ?? []) as Pick<Notice, "title" | "url">[]).map(noticeKey)).size,
  };
});

/**
 * Tugas Rutin (SQL 054): buat tugas hari ini dari aturan rutin di semua aktivitas saya.
 * Jadwal otomatis (pg_cron) sudah melakukannya tiap 00.01 WIB; ini cadangan saat halaman dibuka. Sekali per request.
 */
export const runRepeats = cache(async (): Promise<boolean> => {
  if (isDemoMode) return false;
  const { user } = await getMe();
  if (!user) return false;
  const supabase = await createClient();
  // SQL 078 (kecepatan): satu panggilan ringan. Di database dibatasi maks sekali per 3 jam per orang
  // (dan selalu jalan lagi saat ganti hari), karena jadwal otomatis 00.01 WIB sudah mengerjakan semuanya.
  const tick = await supabase.rpc("ws_auto_tick");
  // false = baru saja dirapikan, tidak ada yang berubah.
  if (!tick.error) return tick.data !== false;
  // Cadangan bila SQL 078 belum dijalankan: cara lama, tapi keduanya bersamaan.
  await Promise.all([
    supabase.rpc("ws_repeat_run", { p_ws: null }),
    // SQL 076: tugas selesai kemarin pindah ke Arsip + timer yang lupa dihentikan ditutup (maks 12 jam).
    supabase.rpc("ws_tidy", { p_ws: null }),
  ]);
  return true;
});

/** Daftar aktivitas saya TANPA hitungan tugas (satu permintaan ringan). Cukup untuk pilihan nama aktivitas. */
export const getMyWsList = cache(async (): Promise<(Workspace & { role: WsRole })[]> => {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workspace_members")
    .select("role, workspaces(*)")
    .eq("user_id", user.id)
    .eq("status", "active");
  if (error || !data) return [];
  return (data as unknown as { role: WsRole; workspaces: Workspace | null }[]).filter((r) => r.workspaces).map((r) => ({ ...(r.workspaces as Workspace), role: r.role }));
});

export const getMyWorkspaces = cache(async (): Promise<MyWorkspace[]> => {
  const { user } = await getMe();
  if (!user) return [];
  const [rows] = await Promise.all([getMyWsList(), runRepeats()]);
  const list = rows.map((w) => ({ ...w, open: 0, mine: 0, late: 0 }));
  if (!list.length) return [];
  const supabase = await createClient();
  // Hanya kolom untuk menghitung, bukan seluruh isi tugas.
  const { data: tasks } = await supabase.from("ws_tasks").select("workspace_id, assignee_id, helpers, status, plan_date, due_date, archived").eq("status", "open").in("workspace_id", list.map((w) => w.id)).limit(2000);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  for (const t of (tasks ?? []) as TeamTask[]) {
    const w = list.find((x) => x.id === t.workspace_id);
    if (!w || t.archived) continue;
    w.open++;
    if (onTask(t, user.id)) w.mine++;
    if (isLate(t, today)) w.late++;
  }
  return list.sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name));
});

export async function getMyInvites(): Promise<Invite[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_ws_invites");
  return error ? [] : ((data ?? []) as Invite[]);
}

async function getWorkspaceRaw(id: string) {
  if (isDemoMode || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const { user } = await getMe();
  if (!user) return null;
  const tick = runRepeats();
  const supabase = await createClient();
  const read = () => Promise.all([
    supabase.from("workspaces").select("*").eq("id", id).maybeSingle(),
    supabase.rpc("ws_people", { p_ws: id }),
    // Tugas aktif semuanya; arsip cukup yang terbaru (tugas rutin bisa menumpuk ratusan).
    Promise.all([
      supabase.from("ws_tasks").select("*").eq("workspace_id", id).eq("archived", false).order("plan_date").order("created_at").limit(1500),
      supabase.from("ws_tasks").select("*").eq("workspace_id", id).eq("archived", true).order("updated_at", { ascending: false }).limit(600),
    ]).then(([a, b]) => ({ data: [...(a.data ?? []), ...(b.data ?? [])] })),
    supabase.from("ws_sections").select("*").eq("workspace_id", id).eq("archived", false).order("sort").order("created_at"),
    supabase.from("ws_goals").select("*").eq("workspace_id", id).neq("status", "dropped").order("created_at"),
    supabase.from("ws_repeats").select("*").eq("workspace_id", id).order("active", { ascending: false }).order("created_at"),
    supabase.from("ws_comments").select("task_id").eq("workspace_id", id).limit(3000),
    supabase.from("ws_task_items").select("*").eq("workspace_id", id).limit(5000),
  ]);
  // Dibaca bersamaan dengan merapikan tugas rutin. Dibaca ulang hanya bila memang ada yang dirapikan (jarang).
  const first = await read();
  const [{ data: ws }, { data: people }, { data: tasks }, sec, gl, rp, { data: cc }, it] = (await tick) ? await read() : first;
  if (!ws) return null;
  const ppl = (people ?? []) as Person[];
  const me = ppl.find((p) => p.user_id === user.id && p.status === "active");
  if (!me) return null;
  const comments: Record<string, number> = {};
  for (const c of (cc ?? []) as { task_id: string }[]) comments[c.task_id] = (comments[c.task_id] ?? 0) + 1;
  const items: Record<string, { done: number; total: number }> = {};
  for (const i of (it.error ? [] : (it.data ?? [])) as TaskItem[]) {
    if (isHead(i)) continue;
    const x = (items[i.task_id] ??= { done: 0, total: 0 });
    x.total++;
    if (i.done) x.done++;
  }
  return {
    ws: ws as Workspace & { dream_id?: string | null },
    people: ppl,
    // Pengelola tanpa Plus (pemilik & dirinya sama-sama tidak Plus): haknya seperti anggota (SQL 027/052).
    role: (me.role === "admin" && me.plus === false ? "member" : me.role) as WsRole,
    me: user.id,
    tasks: (tasks ?? []) as TeamTask[],
    comments,
    items,
    checklist: !it.error,
    /** SQL 028 aktif: banyak pengerjaan, bukti, CC checklist. */
    collab: "require_proof" in (ws as object),
    sections: sec.error ? null : ((sec.data ?? []) as Section[]),
    /** Aturan Tugas Rutin (SQL 054). null = SQL belum dijalankan. */
    repeats: rp.error ? null : ((rp.data ?? []) as RepeatRule[]).map((r) => ({ ...r, items: Array.isArray(r.items) ? r.items.map(String) : [], days: (r.days ?? []).map(Number) })),
    goals: gl.error ? [] : ((gl.data ?? []) as Goal[]).map((g) => ({ ...g, target_value: g.target_value === null ? null : Number(g.target_value), current_value: Number(g.current_value) })),
  };
}
export const getWorkspace = cache(getWorkspaceRaw);

/**
 * Satu tugas + data aktivitas yang dibutuhkan halaman tugas.
 * Kecepatan (14 Des): TIDAK memuat semua tugas/checklist/komentar aktivitas (bisa ribuan baris tugas rutin),
 * cukup tugas ini, riwayat tugas rutinnya (bila rutin), orang, tahapan, target, dan aturan rutin. Semua bersamaan.
 */
export async function getTask(wsId: string, taskId: string) {
  if (isDemoMode || !/^[0-9a-f-]{36}$/.test(wsId) || !/^[0-9a-f-]{36}$/.test(taskId)) return null;
  const { user } = await getMe();
  if (!user) return null;
  await runRepeats();
  const supabase = await createClient();
  const [{ data: ws }, { data: people }, { data: task }, sec, gl, rp, { data: list }, it] = await Promise.all([
    supabase.from("workspaces").select("*").eq("id", wsId).maybeSingle(),
    supabase.rpc("ws_people", { p_ws: wsId }),
    supabase.from("ws_tasks").select("*").eq("id", taskId).eq("workspace_id", wsId).maybeSingle(),
    supabase.from("ws_sections").select("*").eq("workspace_id", wsId).eq("archived", false).order("sort").order("created_at"),
    supabase.from("ws_goals").select("*").eq("workspace_id", wsId).neq("status", "dropped").order("created_at"),
    supabase.from("ws_repeats").select("*").eq("workspace_id", wsId).order("active", { ascending: false }).order("created_at"),
    supabase.from("ws_comments").select("*").eq("task_id", taskId).order("created_at").limit(300),
    supabase.from("ws_task_items").select("*").eq("task_id", taskId).order("sort").order("created_at"),
  ]);
  if (!ws || !task) return null;
  const ppl = (people ?? []) as Person[];
  const me = ppl.find((p) => p.user_id === user.id && p.status === "active");
  if (!me) return null;
  const t = task as TeamTask;
  // Riwayat tugas rutin ini saja (untuk "konsisten x hari"), bukan semua tugas aktivitas.
  const runs = t.repeat_id
    ? (((await supabase.from("ws_tasks").select("*").eq("workspace_id", wsId).eq("repeat_id", t.repeat_id).order("repeat_date", { ascending: false }).limit(400)).data ?? []) as TeamTask[])
    : [t];
  return {
    ws: ws as Workspace & { dream_id?: string | null },
    people: ppl,
    role: (me.role === "admin" && me.plus === false ? "member" : me.role) as WsRole,
    me: user.id,
    tasks: runs.some((r) => r.id === t.id) ? runs : [t, ...runs],
    collab: "require_proof" in (ws as object),
    sections: sec.error ? null : ((sec.data ?? []) as Section[]),
    repeats: rp.error ? null : ((rp.data ?? []) as RepeatRule[]).map((r) => ({ ...r, items: Array.isArray(r.items) ? r.items.map(String) : [], days: (r.days ?? []).map(Number) })),
    goals: gl.error ? [] : ((gl.data ?? []) as Goal[]).map((g) => ({ ...g, target_value: g.target_value === null ? null : Number(g.target_value), current_value: Number(g.current_value) })),
    task: t,
    list: (list ?? []) as TaskComment[],
    taskItems: it.error ? null : ((it.data ?? []) as TaskItem[]),
  };
}

export type MyTeamTask = TeamTask & { ws_name: string; comments: number; /** SQL 137 */ ws_mode?: string; /** Aktivitas sendiri (SQL 074). */ ws_solo?: boolean };

/** Tugas tim untuk Laporan Harian & Home: yang terbuka sampai besok, plus yang selesai hari ini. */
export const getMyTeamTasks = cache(async (today: string, tomorrow: string): Promise<MyTeamTask[]> => {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const tick = runRepeats();
  const supabase = await createClient();
  const startJkt = new Date(`${today}T00:00:00+07:00`).toISOString();
  const when = `and(status.eq.open,plan_date.lte.${tomorrow}),and(status.eq.done,done_at.gte."${startJkt}"),status.eq.review`;
  const read = () => Promise.all([
    supabase.from("ws_tasks").select("*, workspaces(*)").eq("assignee_id", user.id).or(when).order("plan_date").limit(100),
    // Tugas di mana saya ikut mengerjakan (SQL 028). Error = kolom belum ada, abaikan.
    supabase.from("ws_tasks").select("*, workspaces(*)").contains("helpers", [user.id]).or(when).order("plan_date").limit(100),
  ]);
  // Dibaca bersamaan dengan merapikan tugas rutin. Dibaca ulang hanya bila memang ada yang dirapikan (jarang).
  const first = await read();
  const [{ data, error }, helping] = (await tick) ? await read() : first;
  if (error || !data) return [];
  type Row = TeamTask & { workspaces: { name: string; archived: boolean; work_mode?: string; solo?: boolean } | null };
  const all = [...(data as unknown as Row[]), ...((helping.error ? [] : (helping.data ?? [])) as unknown as Row[])].filter((t, i, a) => a.findIndex((x) => x.id === t.id) === i);
  const rows = all.filter((t) => t.workspaces && !t.workspaces.archived && !t.archived).sort((a, b) => a.plan_date.localeCompare(b.plan_date));
  const ids = rows.map((r) => r.id);
  const counts: Record<string, number> = {};
  const lateIds = rows.filter((r) => r.repeat_id && r.status === "open" && (r.repeat_date ?? r.plan_date) < today).map((r) => r.id);
  const [{ data: cc }, { data: it }] = await Promise.all([
    ids.length ? supabase.from("ws_comments").select("task_id").in("task_id", ids) : { data: [] },
    lateIds.length ? supabase.from("ws_task_items").select("*").in("task_id", lateIds) : { data: [] },
  ]);
  if (ids.length) {
    for (const c of (cc ?? []) as { task_id: string }[]) counts[c.task_id] = (counts[c.task_id] ?? 0) + 1;
  }
  // Tugas rutin yang lewat harinya (SQL 077): berapa poin yang masih kurang.
  const left: Record<string, number> = {};
  if (lateIds.length) {
    for (const i of (it ?? []) as TaskItem[]) if (isPending(i)) left[i.task_id] = (left[i.task_id] ?? 0) + 1;
  }
  return rows.map(({ workspaces, ...t }) => ({ ...t, ws_name: workspaces?.name ?? "Tim", ws_mode: workspaces?.work_mode ?? "task", ws_solo: !!workspaces?.solo, comments: counts[t.id] ?? 0, ...(lateIds.includes(t.id) ? { items_left: left[t.id] ?? 0 } : {}) }));
});

/** Tugas saya yang jadwalnya lusa dan seterusnya, untuk bagian "Akan datang" di Hari ini. */
export const getMyUpcomingTasks = cache(async (after: string): Promise<MyTeamTask[]> => {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const read = () => supabase.from("ws_tasks").select("*, workspaces(*)").eq("status", "open").gt("plan_date", after);
  const [mine, helping] = await Promise.all([
    read().eq("assignee_id", user.id).order("plan_date").limit(60),
    read().contains("helpers", [user.id]).order("plan_date").limit(60),
  ]);
  type Row = TeamTask & { workspaces: { name: string; archived: boolean; work_mode?: string; solo?: boolean } | null };
  return ([...(mine.data ?? []), ...(helping.data ?? [])] as unknown as Row[])
    .filter((t, i, a) => a.findIndex((x) => x.id === t.id) === i && t.workspaces && !t.workspaces.archived && !t.archived)
    .map(({ workspaces, ...t }) => ({ ...t, ws_name: workspaces?.name ?? "Tim", ws_mode: workspaces?.work_mode ?? "task", ws_solo: !!workspaces?.solo, comments: 0 }));
});

export type MyTeamItem = TaskItem & { task_title: string; task_started: boolean; workspace_id: string; ws_name: string };

/** Poin checklist yang di-CC ke saya (SQL 028/064): belum dicentang (deadline sampai `until`), plus yang dicentang hari ini. */
export const getMyTeamItems = cache(async (today: string, until: string): Promise<MyTeamItem[]> => {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const startJkt = new Date(`${today}T00:00:00+07:00`).toISOString();
  const { data, error } = await supabase
    .from("ws_task_items")
    .select("*, ws_tasks(title, status, started_at, archived, workspaces(name, archived))")
    .eq("assignee_id", user.id)
    .or(`done.eq.false,done_at.gte."${startJkt}"`)
    .order("plan_date", { nullsFirst: true })
    .limit(80);
  if (error || !data) return [];
  type Row = TaskItem & { workspace_id: string; ws_tasks: { title: string; status: string; started_at: string | null; archived?: boolean; workspaces: { name: string; archived: boolean } | null } | null };
  return (data as unknown as Row[])
    .filter((i) => !isHead(i) && !i.outcome && (!i.plan_date || i.plan_date <= until || i.done))
    .filter((i) => i.ws_tasks && i.ws_tasks.status !== "closed" && !i.ws_tasks.archived && i.ws_tasks.workspaces && !i.ws_tasks.workspaces.archived)
    .map(({ ws_tasks, ...i }) => ({ ...i, task_title: ws_tasks?.title ?? "Tugas", task_started: !!ws_tasks?.started_at, ws_name: ws_tasks?.workspaces?.name ?? "Tim" }));
});

/** Nama pengerjaan: "Budi" atau "Budi +2". */
export const whoLabel = (t: Pick<TeamTask, "assignee_id" | "helpers">, nameOf: (uid: string | null) => string) => {
  const n = (t.helpers ?? []).filter((h) => h !== t.assignee_id).length;
  return n ? `${nameOf(t.assignee_id)} +${n}` : nameOf(t.assignee_id);
};

/**
 * Pemberitahuan terbaru. Yang serupa (judul + tujuan sama) digabung jadi satu baris supaya lonceng tidak dobel
 * (Ridha, 15 Des 2026). Baris gabungan memakai yang terbaru; belum dibaca bila salah satunya belum dibaca.
 */
export async function getNotices(limit = 20): Promise<Notice[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  // Yang belum dibaca selalu ikut walau sudah lama, supaya angka di lonceng sama dengan isi daftarnya.
  // Yang sudah beres atau digeser (resolved_at, SQL 153) tidak ditampilkan. Kolomnya belum ada = tampilkan semua seperti dulu.
  const recent = () => supabase.from("notifications").select("*");
  const newest = { ascending: false } as const;
  const [first, { data: old }] = await Promise.all([
    recent().is("resolved_at", null).order("created_at", newest).limit(limit * 5),
    supabase.from("notifications").select("*").is("read_at", null).order("created_at", newest).limit(1000),
  ]);
  const { data, error } = first.error ? await recent().order("created_at", newest).limit(limit * 5) : first;
  if (error) return [];
  const seen = new Set((data ?? []).map((n) => n.id as string));
  const rows = [...(data ?? []), ...(old ?? []).filter((n) => !seen.has(n.id as string))] as Notice[];
  const groups = new Map<string, Notice>();
  for (const n of rows) {
    const g = groups.get(noticeKey(n));
    if (!g) {
      if (groups.size >= limit && n.read_at) continue;
      groups.set(noticeKey(n), { ...n, ids: [n.id], count: 1 });
      continue;
    }
    g.ids!.push(n.id);
    g.count = (g.count ?? 1) + 1;
    if (!n.read_at) g.read_at = null;
  }
  return [...groups.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Nama tampil: nama lengkap (bila berisi huruf/angka), lalu @username, lalu "Anggota". */
export const personName = (p?: Pick<Person, "full_name" | "username"> | null) => {
  const n = p?.full_name?.trim();
  return n && /[\p{L}\p{N}]/u.test(n) ? n : p?.username ? `@${p.username}` : "Anggota";
};

export type Alert = TeamTask & { ws_name: string; who: string };

/**
 * Untuk pemilik/admin: tugas anggota yang terlambat (jadwal/tenggat lewat, belum selesai) di semua ruang kerja yang ia kelola.
 * Ditampilkan merah dengan pilihan selesai, jadwal ulang, atau batal.
 */
export const getManagedAlerts = cache(async (today: string): Promise<Alert[]> => {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const { data: mine, error } = await supabase.from("workspace_members").select("workspace_id, role, workspaces(name, archived)").eq("user_id", user.id).eq("status", "active").in("role", ["owner", "admin"]);
  if (error || !mine?.length) return [];
  const ws = (mine as unknown as { workspace_id: string; workspaces: { name: string; archived: boolean } | null }[]).filter((m) => m.workspaces && !m.workspaces.archived);
  if (!ws.length) return [];
  const ids = ws.map((w) => w.workspace_id);
  const { data: tasks } = await supabase
    .from("ws_tasks")
    .select("*")
    .in("workspace_id", ids)
    .eq("status", "open")
    .or(`plan_date.lt.${today},due_date.lt.${today}`)
    .order("plan_date")
    .limit(100);
  // Yang sudah dikembalikan atasan & masih dalam waktu perbaikan tidak perlu tindakan lagi.
  const list = ((tasks ?? []) as TeamTask[]).filter((t) => !t.archived && !waitingFix(t, today));
  if (!list.length) return [];
  const people = await Promise.all([...new Set(list.map((t) => t.workspace_id))].map(async (w) => ({ w, p: ((await supabase.rpc("ws_people", { p_ws: w })).data ?? []) as Person[] })));
  return list.map((t) => ({
    ...t,
    ws_name: ws.find((w) => w.workspace_id === t.workspace_id)?.workspaces?.name ?? "Tim",
    who: t.assignee_id ? personName(people.find((x) => x.w === t.workspace_id)?.p.find((p) => p.user_id === t.assignee_id)) : "Belum ditentukan",
  }));
});

/** Diskusi tim (SQL 026). null = belum aktif. */
export async function getMessages(ws: string): Promise<TeamMessage[] | null> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("ws_messages").select("id, user_id, body, created_at").eq("workspace_id", ws).order("created_at", { ascending: false }).limit(100);
  return error ? null : ((data ?? []) as TeamMessage[]).reverse();
}

/** SQL 038 sudah dijalankan? (jenis Aktivitas selain Perusahaan & Project) */
export const activitiesReady = cache(async () => {
  if (isDemoMode) return true;
  const supabase = await createClient();
  const { error } = await supabase.from("workspaces").select("icon").limit(1);
  return !error;
});

/**
 * Boleh membuat aktivitas? Plus/staf: semua jenis. Akun gratis: hanya Project, sebanyak batas Gratis
 * fitur "Aktivitas" di Admin > Paket (SQL 040), dihitung dari aktivitas milik sendiri yang belum diarsipkan.
 */
export const getCreateAllowance = cache(async (): Promise<{ plus: boolean; freeLimit: number; freeLeft: number }> => {
  const [acc, features, list] = await Promise.all([getAccount(), getFeatures(), getMyWorkspaces()]);
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const f = features.find((x) => x.key === "team_workspace");
  const freeLimit = f?.free_limit ?? 0;
  const owned = list.filter((w) => w.role === "owner" && !w.archived && !w.solo).length;
  return { plus, freeLimit, freeLeft: plus ? 0 : Math.max(0, freeLimit - owned) };
});

export type WsTemplate = { id: string; owner_id: string; workspace_id: string | null; kind: "checklist" | "activity"; name: string; data: { items?: string[]; sections?: { name: string; tasks: { t: string; items?: string[] }[] }[] }; uses: number; created_at: string };

/** Template (SQL 053) yang bisa dipakai di aktivitas ini: milik saya + yang disimpan di aktivitas ini. null = SQL belum jalan. */
async function getTemplatesRaw(wsId: string, kind: WsTemplate["kind"]): Promise<WsTemplate[] | null> {
  if (isDemoMode) return null;
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("ws_templates").select("*").eq("kind", kind).or(`owner_id.eq.${user.id},workspace_id.eq.${wsId}`).order("uses", { ascending: false }).order("created_at", { ascending: false }).limit(50);
  if (error) return null;
  return (data ?? []) as WsTemplate[];
}
export const getTemplates = cache(getTemplatesRaw);

/* ---------------- ACC atasan (SQL 066) ---------------- */

export type AccItem = {
  id: string;
  ws: string;
  ws_name: string;
  title: string;
  review_at: string;
  who: string;
  proof_link: string | null;
  proof_note: string | null;
  review_count: number;
  items_done: number;
  items_total: number;
  /** SQL 068: bukti per poin checklist. */
  item_proofs?: { title: string; kind: string | null; value: string }[];
  /** SQL 075: jawaban uang + catatan uang dari tugas, dan apakah atasan sudah mengubah catatan. */
  fin_state?: "none" | "recorded" | null;
  money_on?: boolean;
  money?: { id: string; kind: "in" | "out"; amount: number; note: string | null; pocket: string | null; status?: "pending" | "recorded" | "rejected" | "cancelled" }[];
  edited?: boolean;
  /** Saya anggota aktivitas ini (bisa buka detail tugas). Pimpinan induk = false. */
  member: boolean;
};

/** Tugas yang menunggu ACC saya. Kosong bila SQL 066 belum jalan. */
export const getAccQueue = cache(async (): Promise<AccItem[]> => {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_acc_queue");
  if (error || !Array.isArray(data)) return [];
  return data as AccItem[];
});

/** Tugas rutin yang lewat harinya & belum lengkap, menunggu keputusan atasan (SQL 077). */
export type LateItem = {
  id: string;
  ws: string;
  ws_name: string;
  title: string;
  repeat_date: string;
  status: "open" | "closed";
  late_until: string | null;
  asked_at: string | null;
  who: string;
  items_done: number;
  items_total: number;
  missing: string[];
  member: boolean;
  /** Alasan dari yang mengerjakan (SQL 124), bila sudah melapor. */
  report?: { text: string; note: string | null };
};

/** Daftar "Tugas rutin belum lengkap" milik atasan. Kosong bila SQL 077 belum jalan. */
export const getLateQueue = cache(async (): Promise<LateItem[]> => {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_late_queue");
  if (error || !Array.isArray(data)) return [];
  const list = data as LateItem[];
  if (!list.length) return list;
  const { data: rep } = await supabase.from("ws_task_reports").select("*").in("task_id", list.map((q) => q.id)).order("created_at", { ascending: false });
  const last = new Map<string, LateItem["report"]>();
  for (const r of (rep ?? []) as UnfinishedReport[]) if (!last.has(r.task_id)) last.set(r.task_id, { text: kindText(r), note: r.kind === "points" ? pointsText(r.points) : r.note });
  return list.map((q) => ({ ...q, report: last.get(q.id) }));
});

/** Fitur ACC atasan sudah aktif di database (SQL 066)? */
export const accReady = cache(async () => {
  if (isDemoMode) return false;
  const supabase = await createClient();
  const { error } = await supabase.from("workspaces").select("approval").limit(1);
  return !error;
});

/**
 * Tampilkan kotak "Perlu ACC atasan" di tugas / tugas rutin? (SQL 066 + 075)
 * Ya di mode "Pilih per tugas", dan juga saat ACC belum dipakai: mencentangnya otomatis menyalakan mode per tugas.
 */
export async function accPerTask(ws: Workspace, role: string | null | undefined): Promise<boolean> {
  if (ws.approval === "some") return true;
  if (ws.approval !== "off" || ws.solo || !("require_proof" in ws)) return false;
  return role === "owner" ? (await getCreateAllowance()).plus : true;
}
