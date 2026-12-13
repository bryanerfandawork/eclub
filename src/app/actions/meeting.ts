"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { notifyTeam, pushAgendaGuests } from "@/lib/team-notify";
import { todayJakarta } from "@/lib/format";
import { parseItems } from "@/lib/repeat";
import { getAgendaAllowance } from "@/lib/agenda";
import { lines, wib, type Proposal } from "@/lib/meeting-shared";
import type { FormState } from "./auth";

/* Catatan rapat (SQL 072). */

const DEMO = "Mode demo: data belum bisa disimpan.";
const NO_SQL = "Catatan rapat aktif setelah SQL 072 dijalankan.";
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isTime = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/.test(v);

function dbError(e: { message?: string; code?: string } | null, fallback: string) {
  if (!e) return fallback;
  if (e.code === "42P01" || e.code === "42883" || e.code === "PGRST202" || e.code === "PGRST205" || /does not exist|schema cache/i.test(e.message ?? "")) return NO_SQL;
  if (e.code === "42501") return "Anda belum boleh menulis catatan rapat di aktivitas ini. Minta pemilik/Pengelola menunjuk Anda (minimal Plus).";
  if (e.code === "P0001" && e.message) return e.message;
  return fallback;
}

async function me() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, uid: user?.id ?? "" };
}

function refresh(ws: string, mid?: string) {
  if (mid) revalidatePath(`/tim/${ws}/rapat/${mid}`);
  revalidatePath(`/tim/${ws}`, "layout");
  revalidatePath("/today");
}

/** Jam mulai/selesai dari tanggal + "HH:MM" (selesai lewat tengah malam = besoknya). */
function times(date: string, start: string, end: string) {
  const s = isTime(start) ? wib(date, start) : null;
  let e = isTime(end) ? wib(date, end) : null;
  if (s && e && Date.parse(e) < Date.parse(s)) e = new Date(Date.parse(e) + 86_400_000).toISOString();
  return { started_at: s, ended_at: s ? e : null };
}

const guestsOf = (f: FormData) =>
  [...new Set(str(f, "guests", 600).split(/[,;\n]+/).map((x) => x.trim().slice(0, 80)).filter(Boolean))].slice(0, 30);

/* ---------------- Buat & ubah ---------------- */

export async function createMeeting(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const title = str(f, "title", 160);
  const date = str(f, "date") || todayJakarta();
  const now = str(f, "mode") === "now";
  if (!isId(ws)) return { error: "Aktivitas tidak dikenal." };
  if (!title) return { error: "Tulis judul rapatnya, mis. Rapat mingguan." };
  if (!isDate(date)) return { error: "Tanggal tidak valid." };
  const t = now ? { started_at: new Date().toISOString(), ended_at: null } : times(date, str(f, "start"), str(f, "end"));
  const { supabase, uid } = await me();
  const row = {
    workspace_id: ws,
    created_by: uid,
    title,
    meet_date: now ? todayJakarta() : date,
    ...t,
    place: str(f, "place", 300) || null,
    agenda: str(f, "agenda", 4000) || null,
    secret: f.get("secret") === "on",
    prev_id: isId(str(f, "prev_id")) ? str(f, "prev_id") : null,
    agenda_id: isId(str(f, "agenda_id")) ? str(f, "agenda_id") : null,
    template: str(f, "template", 40) || null,
    status: now ? "live" : "draft",
  };
  const { data, error } = await supabase.from("ws_meetings").insert(row).select("id").single();
  if (error || !data) return { error: dbError(error, "Gagal membuat catatan rapat.") };
  const mid = data.id as string;
  const ids = [...new Set([uid, ...f.getAll("people").map(String).filter(isId)])].slice(0, 100);
  const rows = [...ids.map((user_id) => ({ meeting_id: mid, user_id, status: "hadir" })), ...guestsOf(f).map((guest_name) => ({ meeting_id: mid, guest_name, status: "hadir" }))];
  if (rows.length) await supabase.from("ws_meeting_people").insert(rows);

  // Rapat untuk nanti: sekalian jadi Acara (undangan + pengingat HP).
  if (!now && !row.agenda_id && f.get("make_agenda") === "on" && row.started_at) {
    const allow = await getAgendaAllowance();
    if (allow.left === null || allow.left > 0) {
      const { data: ag } = await supabase
        .from("agenda")
        .insert({ owner_id: uid, title, description: row.agenda, location: row.place, starts_at: row.started_at, ends_at: row.ended_at, all_day: false, workspace_id: ws, remind: [60], source: "manual" })
        .select("id")
        .single();
      if (ag) {
        await supabase.from("ws_meetings").update({ agenda_id: ag.id }).eq("id", mid);
        const guests = ids.filter((x) => x !== uid);
        if (guests.length) await supabase.rpc("agenda_add_guests", { p_id: ag.id, p_users: guests });
        pushAgendaGuests(ag.id, guests, "📅 Undangan rapat", `${title} · ${new Date(row.started_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`, `/tim/acara/${ag.id}`);
      }
    }
  }
  refresh(ws, mid);
  redirect(`/tim/${ws}/rapat/${mid}${now ? "?mulai=1" : "?baru=1"}`);
}

export async function saveMeetingInfo(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const id = str(f, "id");
  const title = str(f, "title", 160);
  const date = str(f, "date");
  if (!title) return { error: "Judul wajib diisi." };
  if (!isDate(date)) return { error: "Tanggal tidak valid." };
  const { supabase } = await me();
  const patch: Record<string, unknown> = {
    title,
    meet_date: date,
    place: str(f, "place", 300) || null,
    secret: f.get("secret") === "on",
    prev_id: isId(str(f, "prev_id")) && str(f, "prev_id") !== id ? str(f, "prev_id") : null,
  };
  if (f.has("start")) Object.assign(patch, times(date, str(f, "start"), str(f, "end")));
  const { error } = await supabase.from("ws_meetings").update(patch).eq("id", id);
  if (error) return { error: dbError(error, "Gagal menyimpan.") };
  refresh(ws, id);
  return { message: "Tersimpan ✓" };
}

export async function saveMeetingNotes(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const id = str(f, "id");
  const { supabase } = await me();
  const { error } = await supabase
    .from("ws_meetings")
    .update({ agenda: str(f, "agenda", 4000) || null, discussed: str(f, "discussed", 12000) || null, decided: str(f, "decided", 8000) || null, followup: str(f, "followup", 8000) || null })
    .eq("id", id);
  if (error) return { error: dbError(error, "Gagal menyimpan catatan.") };
  refresh(ws, id);
  return { message: "Catatan tersimpan ✓" };
}

/** Simpan otomatis saat rapat berlangsung (belum ditutup). */
export async function autosaveMeetingNotes(ws: string, id: string, v: { agenda: string; discussed: string; decided: string; followup: string }): Promise<{ ok?: boolean; error?: string }> {
  if (isDemoMode) return { error: DEMO };
  if (!isId(ws) || !isId(id)) return { error: "Rapat tidak dikenal." };
  const t = (x: unknown, max: number) => String(x ?? "").trim().slice(0, max) || null;
  const { supabase } = await me();
  const { data, error } = await supabase
    .from("ws_meetings")
    .update({ agenda: t(v.agenda, 4000), discussed: t(v.discussed, 12000), decided: t(v.decided, 8000), followup: t(v.followup, 8000) })
    .eq("id", id)
    .neq("status", "closed")
    .select("id");
  if (error) return { error: dbError(error, "Gagal menyimpan catatan.") };
  if (!data?.length) return { error: "Rapat sudah ditutup. Muat ulang halaman, lalu ubah lewat tombol Simpan." };
  revalidatePath(`/tim/${ws}/rapat/${id}`);
  return { ok: true };
}

/** Timer: mulai rapat sekarang. */
export async function startMeeting(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const id = str(f, "id");
  const { supabase } = await me();
  await supabase.from("ws_meetings").update({ status: "live", started_at: new Date().toISOString(), ended_at: null, meet_date: todayJakarta() }).eq("id", id).neq("status", "closed");
  refresh(ws, id);
}

/** Tutup rapat: jam selesai tercatat, ringkasan terkirim ke peserta, lalu tawarkan action plan. */
export async function closeMeeting(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const id = str(f, "id");
  const { supabase, uid } = await me();
  const { data: m } = await supabase.from("ws_meetings").select("*").eq("id", id).maybeSingle();
  if (!m || m.status === "closed") redirect(`/tim/${ws}/rapat/${id}`);
  const patch: Record<string, unknown> = { status: "closed" };
  if (m.status === "live" && m.started_at && !m.ended_at) patch.ended_at = new Date().toISOString();
  const { error } = await supabase.from("ws_meetings").update(patch).eq("id", id);
  if (error) redirect(`/tim/${ws}/rapat/${id}?pesan=${encodeURIComponent(dbError(error, "Gagal menutup rapat."))}`);
  const { data: ppl } = await supabase.from("ws_meeting_people").select("user_id").eq("meeting_id", id);
  const to = ((ppl ?? []) as { user_id: string | null }[]).map((p) => p.user_id).filter((x): x is string => !!x && x !== uid);
  const dec = lines(m.decided).length;
  const fu = lines(m.followup).length;
  if (to.length) await notifyTeam(ws, to, uid, `📝 Hasil rapat · ${m.title}`.slice(0, 120), `${dec} keputusan · ${fu} tindak lanjut. Ketuk untuk membaca ringkasannya.`, `/tim/${ws}/rapat/${id}`, `rapat-${id}`);
  refresh(ws, id);
  redirect(`/tim/${ws}/rapat/${id}?usulan=1`);
}

export async function deleteMeeting(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const id = str(f, "id");
  const { supabase } = await me();
  await supabase.from("ws_meetings").delete().eq("id", id);
  refresh(ws);
  redirect(`/tim/${ws}?tab=rapat&pesan=${encodeURIComponent("Catatan rapat dihapus")}`);
}

/* ---------------- Peserta ---------------- */

export async function addMeetPeople(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const id = str(f, "id");
  const { supabase } = await me();
  const { data: have } = await supabase.from("ws_meeting_people").select("user_id").eq("meeting_id", id);
  const already = new Set(((have ?? []) as { user_id: string | null }[]).map((p) => p.user_id));
  const rows = [
    ...f
      .getAll("people")
      .map(String)
      .filter((x) => isId(x) && !already.has(x))
      .map((user_id) => ({ meeting_id: id, user_id, status: "hadir" })),
    ...guestsOf(f).map((guest_name) => ({ meeting_id: id, guest_name, status: "hadir" })),
  ];
  if (!rows.length) return { error: "Pilih anggota atau tulis nama tamu." };
  const { error } = await supabase.from("ws_meeting_people").insert(rows);
  if (error) return { error: dbError(error, "Gagal menambah peserta.") };
  refresh(ws, id);
  return { message: `${rows.length} peserta ditambahkan ✓` };
}

export async function setMeetPerson(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const id = str(f, "id");
  const pid = str(f, "pid");
  const status = str(f, "status");
  const { supabase } = await me();
  if (status === "hapus") await supabase.from("ws_meeting_people").delete().eq("id", pid).eq("meeting_id", id);
  else if (["hadir", "izin", "absen"].includes(status)) await supabase.from("ws_meeting_people").update({ status }).eq("id", pid).eq("meeting_id", id);
  refresh(ws, id);
}

/* ---------------- Diskusi ---------------- */

export async function addMeetComment(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const id = str(f, "id");
  const body = str(f, "body", 2000);
  if (!body) return { error: "Tulis pesannya dulu." };
  const { supabase, uid } = await me();
  const { error } = await supabase.from("ws_meeting_comments").insert({ meeting_id: id, user_id: uid, body });
  if (error) return { error: dbError(error, "Gagal mengirim.") };
  const [{ data: m }, { data: ppl }, { data: others }, { data: p }, { data: people }] = await Promise.all([
    supabase.from("ws_meetings").select("title, created_by, secret").eq("id", id).maybeSingle(),
    supabase.from("ws_meeting_people").select("user_id").eq("meeting_id", id),
    supabase.from("ws_meeting_comments").select("user_id").eq("meeting_id", id).limit(50),
    supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle(),
    supabase.rpc("ws_people", { p_ws: ws }),
  ]);
  if (m) {
    const name = (p as { full_name?: string | null } | null)?.full_name ?? "Anggota";
    const names = [...new Set((body.toLowerCase().match(/@([a-z0-9_.]{3,20})/g) ?? []).map((x) => x.slice(1).replace(/\.+$/, "")))];
    const picked = new Set(f.getAll("mention_ids").map(String).filter(isId));
    const inMeet = new Set(((ppl ?? []) as { user_id: string | null }[]).map((x) => x.user_id).filter(Boolean));
    const tagged = ((people ?? []) as { user_id: string; username: string | null; status?: string }[])
      .filter((x) => x.status !== "invited" && ((x.username && names.includes(x.username.toLowerCase())) || picked.has(x.user_id)))
      // Rapat rahasia: hanya peserta yang boleh diberi tahu.
      .filter((x) => !m.secret || inMeet.has(x.user_id) || x.user_id === m.created_by)
      .map((x) => x.user_id)
      .filter((x) => x !== uid);
    const to = [m.created_by, ...inMeet, ...((others ?? []) as { user_id: string }[]).map((o) => o.user_id)].filter((x): x is string => !!x && x !== uid && !tagged.includes(x));
    const url = `/tim/${ws}/rapat/${id}#diskusi`;
    if (tagged.length) await notifyTeam(ws, tagged, uid, `🔔 ${name} menyebut Anda`, `Rapat ${m.title}: ${body.slice(0, 120)}`, url, `sebut-${Date.now()}`);
    if (to.length) await notifyTeam(ws, to, uid, `💬 ${name} · rapat ${m.title}`.slice(0, 120), body.slice(0, 140), url, `rapat-c-${id}`);
  }
  revalidatePath(`/tim/${ws}/rapat/${id}`);
  return { message: "ok" };
}

export async function deleteMeetComment(f: FormData) {
  if (isDemoMode) return;
  const { supabase } = await me();
  await supabase.from("ws_meeting_comments").delete().eq("id", str(f, "cid"));
  revalidatePath(`/tim/${str(f, "ws")}/rapat/${str(f, "id")}`);
}

/* ---------------- Penulis catatan rapat ---------------- */

export async function setMeetWriter(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const { supabase } = await me();
  const { error } = await supabase.rpc("ws_meet_set_writer", { p_ws: ws, p_user: str(f, "user"), p_on: str(f, "on") === "1" });
  refresh(ws);
  if (error) redirect(`/tim/${ws}?tab=anggota&pesan=${encodeURIComponent(dbError(error, "Gagal menyimpan."))}`);
}

/** Jadwalkan rapat ini sebagai Acara (undangan + pengingat HP). */
export async function meetingToAgenda(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const id = str(f, "id");
  const { supabase, uid } = await me();
  const { data: m } = await supabase.from("ws_meetings").select("*").eq("id", id).maybeSingle();
  if (!m || m.agenda_id) redirect(`/tim/${ws}/rapat/${id}`);
  const allow = await getAgendaAllowance();
  if (allow.left !== null && allow.left <= 0) redirect(`/tim/${ws}/rapat/${id}?pesan=${encodeURIComponent("Membuat acara adalah fitur Plus.")}`);
  const start = m.started_at ?? wib(m.meet_date, "09:00");
  const { data: ag, error } = await supabase
    .from("agenda")
    .insert({ owner_id: uid, title: m.title, description: m.agenda, location: m.place, starts_at: start, ends_at: m.ended_at, all_day: false, workspace_id: ws, remind: [60], source: "manual" })
    .select("id")
    .single();
  if (error || !ag) redirect(`/tim/${ws}/rapat/${id}?pesan=${encodeURIComponent("Gagal membuat acara.")}`);
  await supabase.from("ws_meetings").update({ agenda_id: ag.id }).eq("id", id);
  const { data: ppl } = await supabase.from("ws_meeting_people").select("user_id").eq("meeting_id", id);
  const guests = ((ppl ?? []) as { user_id: string | null }[]).map((p) => p.user_id).filter((x): x is string => !!x && x !== uid);
  if (guests.length) await supabase.rpc("agenda_add_guests", { p_id: ag.id, p_users: guests });
  pushAgendaGuests(ag.id, guests, "📅 Undangan rapat", m.title, `/tim/acara/${ag.id}`);
  refresh(ws, id);
  revalidatePath("/tim/acara");
  redirect(`/tim/${ws}/rapat/${id}?pesan=${encodeURIComponent("Acara dibuat ✓ Peserta diundang & diingatkan.")}`);
}

/* ---------------- Action plan ---------------- */

type Result = { ok: boolean; message: string; errors?: string[] };

/**
 * Jadikan usulan hasil rapat: tugas (lengkap dengan checklist, tugas rutin, ACC), poin ke tugas yang ada,
 * tahapan baru, dan acara. Penulis yang bukan pemilik/Pengelola: usulan disimpan dulu, menunggu persetujuan.
 * replace = id usulan lama yang sedang diperiksa (ditandai selesai).
 */
export async function applyMeetingPlan(ws: string, mid: string, list: Proposal[], replace: string[] = []): Promise<Result> {
  if (isDemoMode) return { ok: false, message: DEMO };
  if (!isId(ws) || !isId(mid)) return { ok: false, message: "Rapat tidak dikenal." };
  const { supabase, uid } = await me();
  const [{ data: m }, { data: canEdit }, { data: manage }, { data: w }] = await Promise.all([
    supabase.from("ws_meetings").select("id, title, workspace_id").eq("id", mid).eq("workspace_id", ws).maybeSingle(),
    supabase.rpc("ws_meet_can_edit", { p_meeting: mid }),
    supabase.rpc("ws_is_manager", { p_ws: ws }),
    supabase.from("workspaces").select("name, approval").eq("id", ws).maybeSingle(),
  ]);
  if (!m) return { ok: false, message: "Rapat tidak ditemukan." };
  const picked = list.filter((p) => p.on).slice(0, 60);
  const dropIds = replace.filter(isId);
  if (!canEdit && !(manage && dropIds.length)) return { ok: false, message: "Hanya penulis catatan rapat atau pemilik/Pengelola yang bisa membuat action plan." };
  const wsName = (w as { name?: string } | null)?.name ?? "Aktivitas";

  if (dropIds.length) await supabase.from("ws_meeting_actions").update({ status: "dropped", decided_by: uid, decided_at: new Date().toISOString() }).in("id", dropIds).eq("meeting_id", mid).eq("status", "proposed");
  if (!picked.length) {
    refresh(ws, mid);
    return { ok: true, message: dropIds.length ? "Usulan ditolak ✓" : "Tidak ada usulan yang dipilih." };
  }

  // Penulis bukan pengelola: simpan sebagai usulan, kabari pemilik & Pengelola.
  if (!manage) {
    const { error } = await supabase.from("ws_meeting_actions").insert(picked.map((p) => ({ meeting_id: mid, workspace_id: ws, kind: p.kind, title: (p.title || "Usulan").slice(0, 200), data: p, status: "proposed", created_by: uid })));
    if (error) return { ok: false, message: dbError(error, "Gagal menyimpan usulan.") };
    const { data: ppl } = await supabase.rpc("ws_people", { p_ws: ws });
    const leaders = ((ppl ?? []) as { user_id: string; role: string; status: string }[]).filter((p) => p.status === "active" && (p.role === "owner" || p.role === "admin")).map((p) => p.user_id);
    await notifyTeam(ws, leaders, uid, `🟡 Usulan dari rapat · ${wsName}`.slice(0, 120), `${picked.length} usulan dari "${m.title}" menunggu persetujuan Anda.`, `/tim/${ws}/rapat/${mid}#hasil`, `rapat-u-${mid}`);
    refresh(ws, mid);
    return { ok: true, message: `${picked.length} usulan dikirim ke pemilik/Pengelola untuk disetujui ✓` };
  }

  const errors: string[] = [];
  const made = { task: 0, repeat: 0, item: 0, section: 0, agenda: 0 };
  const log: Record<string, unknown>[] = [];
  const today = todayJakarta();

  // 1. Tahapan: yang diminta langsung + "new:Nama" dari tugas.
  const { data: secRows } = await supabase.from("ws_sections").select("id, name").eq("workspace_id", ws).eq("archived", false);
  const secs = [...((secRows ?? []) as { id: string; name: string }[])];
  const ensureSection = async (name: string, p?: Proposal) => {
    const n = name.trim().slice(0, 40);
    if (!n) return null;
    const found = secs.find((s) => s.name.trim().toLowerCase() === n.toLowerCase());
    if (found) return found.id;
    const { data, error } = await supabase.from("ws_sections").insert({ workspace_id: ws, name: n, sort: secs.length }).select("id, name").single();
    if (error || !data) {
      errors.push(`Tahapan "${n}": ${dbError(error, "gagal dibuat")}`);
      return null;
    }
    secs.push(data as { id: string; name: string });
    made.section++;
    log.push({ meeting_id: mid, workspace_id: ws, kind: "section", title: n, data: p ?? { key: n, on: true, kind: "section", title: n }, status: "done", ref_section: data.id, created_by: uid, decided_by: uid, decided_at: new Date().toISOString() });
    return data.id as string;
  };
  for (const p of picked.filter((x) => x.kind === "section")) await ensureSection(p.title, p);
  const secOf = async (v?: string) => (!v ? null : v.startsWith("new:") ? ensureSection(v.slice(4)) : secs.some((s) => s.id === v) ? v : null);

  const notify = new Map<string, string[]>();
  const tell = (ids: (string | null | undefined)[], title: string) => {
    for (const id of ids) if (id && id !== uid) notify.set(id, [...(notify.get(id) ?? []), title]);
  };
  const approval = (w as { approval?: string } | null)?.approval;

  for (const p of picked) {
    const title = (p.title ?? "").trim().slice(0, 160);
    try {
      if (p.kind === "task") {
        if (!title) throw new Error("judul kosong");
        if (!isId(p.assignee)) throw new Error("pilih siapa yang mengerjakan");
        const plan = isDate(p.plan_date) ? p.plan_date : today;
        const due = isDate(p.due_date) ? p.due_date : plan;
        const helpers = [...new Set((p.helpers ?? []).filter((h) => isId(h) && h !== p.assignee))].slice(0, 20);
        const section_id = await secOf(p.section);
        const base = {
          workspace_id: ws,
          title,
          description: (p.note ?? "").trim().slice(0, 2000) || null,
          assignee_id: p.assignee,
          helpers,
          section_id,
          goal_id: isId(p.goal) ? p.goal : null,
          important: !!p.important,
          ...(approval === "some" ? { need_approval: !!p.need_approval } : {}),
        };
        if (p.repeat === "daily" || p.repeat === "days" || p.repeat === "monthly") {
          const days = p.repeat === "days" ? [...new Set((p.days ?? []).map(Number).filter((d) => d >= 1 && d <= 7))] : [];
          if (p.repeat === "days" && !days.length) days.push(((new Date(`${plan}T00:00:00Z`).getUTCDay() + 6) % 7) + 1);
          const { data, error } = await supabase.from("ws_repeats").insert({ ...base, freq: p.repeat, days, items: parseItems(p.items ?? ""), start_date: plan, created_by: uid }).select("id").single();
          if (error || !data) throw new Error(dbError(error, "tugas rutin gagal dibuat"));
          made.repeat++;
          log.push({ meeting_id: mid, workspace_id: ws, kind: "repeat", title, data: p, status: "done", ref_repeat: data.id, created_by: uid, decided_by: uid, decided_at: new Date().toISOString() });
          tell([p.assignee, ...helpers], `🔁 ${title}`);
          continue;
        }
        const { data, error } = await supabase.from("ws_tasks").insert({ ...base, created_by: uid, plan_date: plan, due_date: due }).select("id").single();
        if (error || !data) throw new Error(error?.code === "42501" ? "hanya pemilik/Pengelola, dan Plus pemilik harus aktif" : dbError(error, "gagal dibuat"));
        const its = (p.items ?? "").split(/\n/).map((x) => x.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, "").trim().slice(0, 200)).filter(Boolean).slice(0, 80);
        if (its.length) await supabase.from("ws_task_items").insert(its.map((t, i) => ({ task_id: data.id, workspace_id: ws, title: t, sort: i })));
        made.task++;
        log.push({ meeting_id: mid, workspace_id: ws, kind: "task", title, data: p, status: "done", ref_task: data.id, ref_section: section_id, created_by: uid, decided_by: uid, decided_at: new Date().toISOString() });
        tell([p.assignee, ...helpers], title);
      } else if (p.kind === "item") {
        if (!isId(p.task_id)) throw new Error("pilih tugasnya");
        const { data: t } = await supabase.from("ws_tasks").select("id, title, assignee_id").eq("id", p.task_id).eq("workspace_id", ws).maybeSingle();
        if (!t) throw new Error("tugas tidak ditemukan");
        const its = (p.items || title).split(/\n/).map((x) => x.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, "").trim().slice(0, 200)).filter(Boolean).slice(0, 50);
        if (!its.length) throw new Error("poin kosong");
        const { count } = await supabase.from("ws_task_items").select("id", { count: "exact", head: true }).eq("task_id", t.id);
        const { error } = await supabase.from("ws_task_items").insert(its.map((x, i) => ({ task_id: t.id, workspace_id: ws, title: x, sort: (count ?? 0) + i })));
        if (error) throw new Error(dbError(error, "poin gagal ditambahkan"));
        made.item += its.length;
        log.push({ meeting_id: mid, workspace_id: ws, kind: "item", title: `${t.title}: ${its[0]}${its.length > 1 ? ` +${its.length - 1}` : ""}`.slice(0, 200), data: p, status: "done", ref_task: t.id, created_by: uid, decided_by: uid, decided_at: new Date().toISOString() });
        tell([t.assignee_id as string | null], `Poin baru di "${t.title}"`);
      } else if (p.kind === "agenda") {
        if (!title) throw new Error("judul acara kosong");
        const date = isDate(p.date) ? p.date : today;
        const start = isTime(p.start) ? p.start : "09:00";
        const t = times(date, start, p.end ?? "");
        const allow = await getAgendaAllowance();
        if (allow.left !== null && allow.left <= 0) throw new Error("membuat acara adalah fitur Plus");
        const { data, error } = await supabase
          .from("agenda")
          .insert({ owner_id: uid, title: title.slice(0, 120), description: `${(p.note ?? "").trim() ? `${p.note?.trim()}\n` : ""}Dari rapat: ${m.title}`.slice(0, 1000), location: (p.place ?? "").trim().slice(0, 200) || null, starts_at: t.started_at, ends_at: t.ended_at, all_day: false, workspace_id: ws, remind: [60], source: "manual" })
          .select("id")
          .single();
        if (error || !data) throw new Error(dbError(error, "acara gagal dibuat"));
        const guests = [...new Set((p.guests ?? []).filter((g) => isId(g) && g !== uid))].slice(0, 100);
        if (guests.length) await supabase.rpc("agenda_add_guests", { p_id: data.id, p_users: guests });
        pushAgendaGuests(data.id, guests, "📅 Undangan acara", `${title} · ${new Date(t.started_at as string).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`, `/tim/acara/${data.id}`);
        made.agenda++;
        log.push({ meeting_id: mid, workspace_id: ws, kind: "agenda", title, data: p, status: "done", ref_agenda: data.id, created_by: uid, decided_by: uid, decided_at: new Date().toISOString() });
      }
    } catch (e) {
      errors.push(`"${title || p.kind}": ${(e as Error).message}`);
    }
  }
  if (log.length) {
    const { error } = await supabase.from("ws_meeting_actions").insert(log);
    if (error) errors.push(dbError(error, "Riwayat hasil rapat gagal dicatat."));
  }
  if (made.repeat) await supabase.rpc("ws_repeat_run", { p_ws: ws });
  for (const [id, titles] of notify) {
    await notifyTeam(ws, [id], uid, `Tugas dari rapat · ${wsName}`.slice(0, 120), titles.length === 1 ? titles[0] : `${titles.length} tugas baru: ${titles.slice(0, 3).join(", ")}${titles.length > 3 ? "…" : ""}`, `/tim/${ws}?tab=tugas&lihat=saya`, `rapat-t-${mid}`);
  }
  refresh(ws, mid);
  revalidatePath("/tim/acara");
  const parts = [made.task && `${made.task} tugas`, made.repeat && `${made.repeat} tugas rutin`, made.item && `${made.item} poin checklist`, made.section && `${made.section} tahapan`, made.agenda && `${made.agenda} acara`].filter(Boolean);
  return { ok: errors.length === 0 || parts.length > 0, message: parts.length ? `Dibuat ✓ ${parts.join(", ")}.` : "Belum ada yang dibuat.", errors };
}
