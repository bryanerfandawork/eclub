import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getWorkspace, isLate, type TeamTask } from "./team";
import { getAccount, getFeatures, isAdmin } from "./plans";
import { lines, type ChildMeetStats, type ChildMeeting, type MeetAction, type MeetComment, type MeetPerson, type MeetRevision, type Meeting } from "./meeting-shared";
export * from "./meeting-shared";

/** Catatan rapat (SQL 072). */

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);

/** SQL 072 sudah dijalankan? */
export const meetingsReady = cache(async () => {
  if (isDemoMode) return false;
  const supabase = await createClient();
  const { error } = await supabase.from("ws_meetings").select("id").limit(1);
  return !error;
});

/** Saya boleh menulis catatan rapat di aktivitas ini? */
export const canWriteMeeting = cache(async (ws: string) => {
  if (isDemoMode || !isId(ws)) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_meet_can_write", { p_ws: ws });
  return !error && data === true;
});

/** Saya sendiri punya hak Plus untuk catatan rapat (untuk pesan "fitur Plus"). */
export async function meetingPlanOk() {
  const [acc, features] = await Promise.all([getAccount(), getFeatures()]);
  if (acc.plan === "plus" || isAdmin(acc.role)) return true;
  const f = features.find((x) => x.key === "ws_meeting");
  return !!f && f.free_limit !== 0;
}

export type ActionState = "done" | "open" | "late" | "review" | "closed" | "made" | "pending" | "gone";
export type ActionView = MeetAction & { state: ActionState; task?: TeamTask | null };

/** Status terkini hasil rapat (tugas selesai / berjalan / terlambat). */
export function actionState(a: MeetAction, tasks: TeamTask[], today: string): ActionView {
  if (a.status === "proposed") return { ...a, state: "pending" };
  if (a.status === "dropped") return { ...a, state: "gone" };
  if (a.kind === "task" || a.kind === "repeat") {
    const t = a.ref_task ? tasks.find((x) => x.id === a.ref_task) : null;
    if (a.kind === "repeat" && !t) return { ...a, state: "made", task: null };
    if (!t) return { ...a, state: "gone", task: null };
    const st: ActionState = t.status === "done" ? "done" : t.status === "review" ? "review" : t.status === "closed" ? "closed" : isLate(t, today) ? "late" : "open";
    return { ...a, state: st, task: t };
  }
  return { ...a, state: "made" };
}

export const STATE_META: Record<ActionState, { label: string; cls: string }> = {
  done: { label: "Selesai", cls: "bg-success/10 text-success" },
  open: { label: "Berjalan", cls: "bg-paper text-muted" },
  late: { label: "Terlambat", cls: "bg-danger/10 text-danger" },
  review: { label: "Menunggu ACC", cls: "bg-gold-soft text-heading" },
  closed: { label: "Batal", cls: "bg-paper text-muted line-through" },
  made: { label: "Dibuat", cls: "bg-success/10 text-success" },
  pending: { label: "Menunggu persetujuan", cls: "bg-gold-soft text-heading" },
  gone: { label: "Dihapus", cls: "bg-paper text-muted" },
};

/** Ringkas: x dari y tugas hasil rapat sudah selesai. */
export function actionProgress(list: ActionView[]) {
  const tasks = list.filter((a) => (a.kind === "task" || a.kind === "repeat") && a.task && a.state !== "closed");
  const done = tasks.filter((a) => a.state === "done").length;
  return { total: tasks.length, done, late: tasks.filter((a) => a.state === "late").length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

export type MeetingCard = Meeting & { people: Pick<MeetPerson, "user_id" | "guest_name" | "status">[]; actions: ActionView[]; comments: number; decisions: number };

/** Semua rapat di aktivitas ini (yang boleh saya lihat), terbaru dulu. q = cari judul/isi. */
export async function listMeetings(wsId: string, tasks: TeamTask[], today: string, q?: string): Promise<MeetingCard[] | null> {
  if (isDemoMode || !isId(wsId)) return null;
  const supabase = await createClient();
  let query = supabase.from("ws_meetings").select("*, ws_meeting_people(user_id, guest_name, status), ws_meeting_actions(*), ws_meeting_comments(id)").eq("workspace_id", wsId);
  const term = (q ?? "").replace(/[%,()*\\]/g, " ").trim().slice(0, 60);
  if (term) query = query.or(["title", "agenda", "discussed", "decided", "followup", "place"].map((c) => `${c}.ilike.%${term}%`).join(","));
  const { data, error } = await query.order("meet_date", { ascending: false }).order("created_at", { ascending: false }).limit(200);
  if (error) return null;
  type Row = Meeting & { ws_meeting_people: MeetCard["people"]; ws_meeting_actions: MeetAction[]; ws_meeting_comments: { id: string }[] };
  type MeetCard = MeetingCard;
  return ((data ?? []) as Row[]).map(({ ws_meeting_people, ws_meeting_actions, ws_meeting_comments, ...m }) => ({
    ...m,
    people: ws_meeting_people ?? [],
    actions: (ws_meeting_actions ?? []).map((a) => actionState(a, tasks, today)),
    comments: (ws_meeting_comments ?? []).length,
    decisions: lines(m.decided).length,
  }));
}

/** Detail satu rapat + konteks aktivitasnya. */
export async function getMeeting(wsId: string, mid: string) {
  if (isDemoMode || !isId(mid)) return null;
  const base = await getWorkspace(wsId);
  if (!base) return null;
  const supabase = await createClient();
  const { data: m } = await supabase.from("ws_meetings").select("*").eq("id", mid).eq("workspace_id", wsId).maybeSingle();
  if (!m) return null;
  const meeting = m as Meeting;
  const [ppl, com, rev, act, next, canWrite, canEditQ] = await Promise.all([
    supabase.from("ws_meeting_people").select("*").eq("meeting_id", mid).order("created_at"),
    supabase.from("ws_meeting_comments").select("*").eq("meeting_id", mid).order("created_at").limit(300),
    supabase.from("ws_meeting_revisions").select("*").eq("meeting_id", mid).order("created_at", { ascending: false }).limit(100),
    supabase.from("ws_meeting_actions").select("*").eq("meeting_id", mid).order("created_at"),
    supabase.from("ws_meetings").select("id, title, meet_date, status").eq("prev_id", mid).order("meet_date"),
    canWriteMeeting(wsId),
    supabase.rpc("ws_meet_can_edit", { p_meeting: mid }),
  ]);
  // Rangkaian rapat sebelumnya (maks. 8 ke belakang).
  const chain: Pick<Meeting, "id" | "title" | "meet_date" | "status" | "prev_id">[] = [];
  let prev = meeting.prev_id;
  while (prev && chain.length < 8) {
    const { data: p } = await supabase.from("ws_meetings").select("id, title, meet_date, status, prev_id").eq("id", prev).maybeSingle();
    if (!p) break;
    chain.unshift(p as (typeof chain)[number]);
    prev = (p as { prev_id: string | null }).prev_id;
  }
  // Rapat lalu = yang disambung, atau rapat selesai terakhir sebelum tanggal ini.
  let last = chain.length ? chain[chain.length - 1] : null;
  if (!last) {
    const { data: l } = await supabase
      .from("ws_meetings")
      .select("id, title, meet_date, status, prev_id")
      .eq("workspace_id", wsId)
      .eq("status", "closed")
      .neq("id", mid)
      .lte("meet_date", meeting.meet_date)
      .order("meet_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    last = (l as (typeof chain)[number] | null) ?? null;
  }
  const lastActions = last ? (((await supabase.from("ws_meeting_actions").select("*").eq("meeting_id", last.id).order("created_at")).data ?? []) as MeetAction[]) : [];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  return {
    ...base,
    meeting,
    attendees: (ppl.data ?? []) as MeetPerson[],
    comments: (com.data ?? []) as MeetComment[],
    revisions: (rev.data ?? []) as MeetRevision[],
    actions: ((act.data ?? []) as MeetAction[]).map((a) => actionState(a, base.tasks, today)),
    next: (next.data ?? []) as Pick<Meeting, "id" | "title" | "meet_date" | "status">[],
    chain,
    last,
    lastActions: lastActions.map((a) => actionState(a, base.tasks, today)),
    canWrite,
    canEdit: canEditQ.data === true,
  };
}

/** Rapat yang bisa dipilih sebagai "lanjutan dari". */
export async function meetingChoices(wsId: string) {
  if (isDemoMode || !isId(wsId)) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("ws_meetings").select("id, title, meet_date").eq("workspace_id", wsId).order("meet_date", { ascending: false }).limit(40);
  return (data ?? []) as { id: string; title: string; meet_date: string }[];
}

/* ---------------- Aktivitas Induk (laporan rapat tim di bawah) ---------------- */

export async function getChildMeetStats(parent: string): Promise<ChildMeetStats[]> {
  if (isDemoMode || !isId(parent)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_meet_child_stats", { p_parent: parent });
  return error || !Array.isArray(data) ? [] : (data as ChildMeetStats[]);
}

export async function getChildMeetings(parent: string, child: string): Promise<ChildMeeting[] | null> {
  if (isDemoMode || !isId(parent) || !isId(child)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_child_meetings", { p_parent: parent, p_child: child });
  return error ? null : ((data ?? []) as ChildMeeting[]);
}
