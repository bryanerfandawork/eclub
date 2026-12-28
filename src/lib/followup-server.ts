import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { todayJakarta } from "./format";
import { byFollowup, dueText, followupUrl, remindKind, type Followup, type FollowupMode, type FollowupRow, type MyFollowup } from "./followup";
import { notifyMember } from "./member-notify";
import { notifyTeam } from "./team-notify";

const jktDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/** Boleh menulis tindak lanjut di aktivitas ini? */
export async function followupMode(ws: { id: string; solo?: boolean | null }): Promise<FollowupMode> {
  if (isDemoMode || ws.solo) return "off";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_followup_ok", { p_ws: ws.id });
  return error ? "off" : data ? "on" : "locked";
}

export async function getTaskFollowups(task: string): Promise<Followup[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("ws_followups").select("*").eq("task_id", task).limit(60);
  return error ? [] : ((data ?? []) as Followup[]).sort(byFollowup);
}

/** Semua yang belum beres di satu aktivitas (halaman Aktivitas). */
async function getWsFollowupsRaw(ws: string): Promise<Followup[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("ws_followups").select("*").eq("workspace_id", ws).eq("done", false).order("created_at").limit(300);
  return error ? [] : ((data ?? []) as Followup[]).sort(byFollowup);
}
export const getWsFollowups = cache(getWsFollowupsRaw);

/** Pesan "Anda disebut" untuk orang yang dituju (lonceng + HP). Diri sendiri tidak dikabari. */
export async function tellFollowup(supabase: SupabaseClient, uid: string, ws: string, task: string | null, user: string, rows: { title: string; due_date: string | null }[]) {
  if (user === uid || !rows.length) return;
  const { data: p } = await supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle();
  const today = todayJakarta();
  const body = rows
    .slice(0, 3)
    .map((r) => `${r.title.slice(0, 90)} (${dueText({ done: false, due_date: r.due_date }, today)})`)
    .join(", ");
  await notifyTeam(
    ws,
    [user],
    uid,
    `📌 ${(p?.full_name as string | null)?.trim() || "Anggota"} menyebut Anda di tindak lanjut`,
    `${rows.length > 1 ? `${rows.length} poin: ` : ""}${body}${rows.length > 3 ? ` +${rows.length - 3} lagi` : ""}`,
    followupUrl({ workspace_id: ws, task_id: task }),
    `tindak-${task ?? ws}`,
  );
}

/**
 * Simpan poin tindak lanjut lalu kabari orang yang dituju. Poin yang sama persis dan belum beres
 * tidak ditulis dua kali (mis. laporan dikirim ulang setelah dikembalikan atasan).
 */
export async function saveFollowups(supabase: SupabaseClient, uid: string, ws: string, task: string, rows: FollowupRow[]): Promise<{ error?: string }> {
  if (!rows.length) return {};
  const { data: old } = await supabase.from("ws_followups").select("title, assignee_id, due_date").eq("task_id", task).eq("done", false);
  const key = (t: string, u: string | null, d: string | null) => `${t.toLowerCase()}|${u}|${d ?? ""}`;
  const seen = new Set(((old ?? []) as Pick<Followup, "title" | "assignee_id" | "due_date">[]).map((o) => key(o.title, o.assignee_id, o.due_date)));
  const list: { workspace_id: string; task_id: string; title: string; assignee_id: string; due_date: string | null }[] = [];
  for (const r of rows) {
    const row = { workspace_id: ws, task_id: task, title: r.title, assignee_id: r.user || uid, due_date: r.due || null };
    const k = key(row.title, row.assignee_id, row.due_date);
    if (seen.has(k)) continue;
    seen.add(k);
    list.push(row);
  }
  if (!list.length) return {};
  const { error } = await supabase.from("ws_followups").insert(list);
  if (error) {
    if (error.code === "P0001" && error.message) return { error: error.message };
    if (error.code === "42P01" || error.code === "PGRST205") return { error: "Tindak lanjut aktif setelah SQL 120 dijalankan." };
    return { error: "Tindak lanjut gagal disimpan. Coba lagi." };
  }
  for (const user of new Set(list.map((l) => l.assignee_id))) await tellFollowup(supabase, uid, ws, task, user, list.filter((l) => l.assignee_id === user));
  return {};
}

/** Untuk Hari ini: semua tindak lanjut saya yang belum beres, plus yang beres hari ini. */
export const getMyFollowups = cache(async (today: string): Promise<MyFollowup[]> => {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const start = new Date(`${today}T00:00:00+07:00`).toISOString();
  const { data, error } = await supabase
    .from("ws_followups")
    .select("*, workspaces(name, archived)")
    .eq("assignee_id", user.id)
    .or(`done.eq.false,done_at.gte."${start}"`)
    .order("due_date", { nullsFirst: false })
    .limit(100);
  if (error || !data) return [];
  const rows = (data as unknown as (Followup & { workspaces: { name: string; archived: boolean } | null })[]).filter((r) => r.workspaces && !r.workspaces.archived);
  // Nama penulisnya, dari daftar anggota tiap aktivitas.
  const wsIds = [...new Set(rows.filter((r) => r.created_by && r.created_by !== user.id).map((r) => r.workspace_id))];
  const names = new Map<string, string>();
  await Promise.all(
    wsIds.map(async (id) => {
      const { data: ppl } = await supabase.rpc("ws_people", { p_ws: id });
      for (const p of (ppl ?? []) as { user_id: string; full_name: string | null; username: string | null }[]) names.set(p.user_id, p.full_name?.trim() || (p.username ? `@${p.username}` : "Anggota"));
    }),
  );
  return rows.map(({ workspaces, ...r }) => ({ ...r, ws_name: workspaces!.name, by: r.created_by && r.created_by !== user.id ? (names.get(r.created_by) ?? "Anggota") : null })).sort(byFollowup);
});

/**
 * Pengingat harian (api/cron/daily): satu pesan per orang walaupun poinnya banyak.
 * Bertahap: lonceng + HP dulu; kalau sudah terlambat juga email; WhatsApp hanya di hari pertama terlambat
 * dan hanya untuk yang mengizinkan pesan WA. notifyMember mencegah kiriman dobel.
 */
export async function sendFollowupReminders(admin: SupabaseClient, today: string): Promise<number> {
  type Row = Followup & { workspaces: { archived: boolean } | null };
  const byUser = new Map<string, { f: Row; kind: NonNullable<ReturnType<typeof remindKind>> }[]>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from("ws_followups")
      .select("*, workspaces(archived)")
      .eq("done", false)
      .not("assignee_id", "is", null)
      .or(`due_date.is.null,due_date.lte.${todayJakarta(1)}`)
      .order("id")
      .range(from, from + 999);
    if (error) return 0; // SQL 120 belum dijalankan
    for (const f of (data ?? []) as unknown as Row[]) {
      const kind = f.workspaces && !f.workspaces.archived ? remindKind(f, jktDay(f.created_at), today) : null;
      if (kind) byUser.set(f.assignee_id!, [...(byUser.get(f.assignee_id!) ?? []), { f, kind }]);
    }
    if (!data || data.length < 1000) break;
  }
  if (!byUser.size) return 0;
  // Hanya anggota yang sudah aktif: yang diundang tapi belum menerima tidak dikirimi.
  const ids = [...byUser.keys()];
  const active = new Set<string>();
  const waOk = new Set<string>();
  for (let i = 0; i < ids.length; i += 200) {
    const part = ids.slice(i, i + 200);
    const [{ data: mem }, { data: prof }] = await Promise.all([
      admin.from("workspace_members").select("workspace_id, user_id").eq("status", "active").in("user_id", part),
      admin.from("profiles").select("id").eq("wa_opt_in", true).in("id", part),
    ]);
    for (const m of mem ?? []) active.add(`${m.workspace_id}|${m.user_id}`);
    for (const p of prof ?? []) waOk.add(p.id as string);
  }
  const jobs = [...byUser]
    .map(([uid, l]) => ({ uid, list: l.filter((x) => active.has(`${x.f.workspace_id}|${uid}`)).sort((a, b) => byFollowup(a.f, b.f)) }))
    .filter((j) => j.list.length);
  let n = 0;
  for (let i = 0; i < jobs.length; i += 10) {
    const res = await Promise.all(
      jobs.slice(i, i + 10).map(({ uid, list }) => {
        const late = list.some((x) => x.kind === "late");
        const firstLate = list.some((x) => x.kind === "late" && x.f.due_date === todayJakarta(-1));
        const one = list[0].f;
        return notifyMember(admin, uid, {
          key: "tindak_lanjut",
          ref: today,
          title: list.length === 1 ? `📌 Tindak lanjut ${late ? "terlambat" : list[0].kind === "today" ? "deadline hari ini" : list[0].kind === "soon" ? "deadline besok" : "belum beres"}` : `📌 ${list.length} tindak lanjut menunggu Anda`,
          body: list.slice(0, 4).map((x) => `${x.f.title.slice(0, 80)} (${dueText(x.f, today)})`).join(", ") + (list.length > 4 ? ` +${list.length - 4} lagi` : ""),
          url: list.length === 1 ? followupUrl(one) : "/today#tindak-lanjut",
          cta: "Buka tindak lanjut",
          channels: ["bell", "push", ...(late ? (["email"] as const) : []), ...(firstLate && waOk.has(uid) ? (["wa"] as const) : [])],
        }).catch(() => false);
      }),
    );
    n += res.filter(Boolean).length;
  }
  return n;
}
