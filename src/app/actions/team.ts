"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { notifyAcc, notifyTeam } from "@/lib/team-notify";
import { todayJakarta } from "@/lib/format";
import { normalizeWa } from "@/lib/project-money";
import { ACT_PRESETS, CUSTOM, hasDream, hasEnd } from "@/lib/activity";
import { parseItems, ruleLabel, type RepeatFreq } from "@/lib/repeat";
import { checkable, headText, isHead, isPending, toLine } from "@/lib/checklist";
import { checkProof, isProofKind, proofKindOf, withProof } from "@/lib/proof";
import { readPoints, submitPoints } from "@/lib/points-server";
import { lineCtx, syncRepeatInstance, syncRuleFromTask, todayInstance } from "@/lib/repeat-sync";
import { usesTaskTimer, type TaskItem } from "@/lib/team";
import { moneyOn, readMoneyRows, type WsMoney } from "@/lib/ws-money";
import { reportMoney } from "@/lib/ws-money-server";
import { readFollowupRows } from "@/lib/followup";
import { saveFollowups } from "@/lib/followup-server";
import type { FormState } from "./auth";
import { cleanLink, safePath } from "@/lib/safe-path";

const DEMO = "Mode demo: data belum bisa disimpan.";
const NO_SQL = "Fitur tim belum aktif. Jalankan SQL 024 dulu.";
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);

/** Pesan error dari database (sudah dalam bahasa Indonesia) atau pesan umum. */
function dbError(e: { message?: string; code?: string } | null, fallback: string) {
  if (!e) return fallback;
  if (e.code === "42883" || e.code === "42P01" || /does not exist|schema cache/i.test(e.message ?? "")) return NO_SQL;
  if (e.code === "P0001" && e.message) return e.message;
  return fallback;
}

async function me() {
  const supabase = await createClient();
  // Kecepatan: token login diperiksa langsung (getClaims), tanpa bertanya ke server login setiap simpan.
  const { data } = await supabase.auth.getClaims();
  return { supabase, uid: data?.claims?.sub ?? "" };
}

function refresh(ws?: string) {
  revalidatePath("/tim");
  if (ws) revalidatePath(`/tim/${ws}`, "layout");
  revalidatePath("/today");
  revalidatePath("/dashboard");
}

/* ---------------- Ruang kerja ---------------- */

const KINDS = ["company", "project", "activity"] as const;
const kindOf = (f: FormData) => (KINDS as readonly string[]).includes(str(f, "kind")) ? (str(f, "kind") as (typeof KINDS)[number]) : "company";
/** Ikon: 1 emoji pendek saja. */
const iconOf = (f: FormData) => {
  const v = str(f, "icon", 16);
  return v && !/[<>"'`]/.test(v) ? v : null;
};

export async function createWorkspace(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const name = str(f, "name", 60);
  const kind = kindOf(f);
  const end = str(f, "end_date");
  if (!name) return { error: kind === "project" ? "Tulis nama project-nya." : kind === "company" ? "Tulis nama perusahaannya." : "Tulis nama aktivitasnya." };
  if (hasEnd(kind) && end && !isDate(end)) return { error: "Tanggal selesai tidak valid." };
  const actType = kind === "activity" ? (/^[a-z]{2,20}$/.test(str(f, "act_type")) ? str(f, "act_type") : CUSTOM) : null;
  const kindLabel = kind === "activity" ? str(f, "kind_label", 30) || (actType && ACT_PRESETS[actType]?.label) || "" : "";
  if (kind === "activity" && !kindLabel) return { error: "Tulis jenis aktivitasnya, mis. Arisan RT." };
  // Data uang project (opsional). Dicek dulu supaya ruang kerja tidak terlanjur dibuat bila WA salah.
  const waRaw = kind === "project" ? str(f, "pic_wa", 30) : "";
  const wa = waRaw ? normalizeWa(waRaw) : null;
  if (waRaw && !wa) return { error: "Nomor WA PIC belum benar. Contoh: 0812 3456 7890." };
  const value = kind === "project" ? Math.max(0, Math.round(Number(String(f.get("value") ?? "").replace(/\D/g, "")) || 0)) : 0;
  const { supabase } = await me();
  const base = { p_name: name, p_kind: kind, p_end: hasEnd(kind) && end ? end : null, p_desc: str(f, "description", 300) || null, p_dream: hasDream(kind) && isId(str(f, "dream_id")) ? str(f, "dream_id") : null };
  let res = await supabase.rpc("ws_create", { ...base, p_icon: kind === "activity" ? iconOf(f) : null, p_act_type: actType, p_kind_label: kindLabel || null, p_level_label: kind === "activity" ? str(f, "level_label", 30) || null : null });
  // SQL 038 belum dijalankan: Perusahaan/Project tetap bisa dibuat lewat fungsi lama.
  if (res.error && kind !== "activity" && (res.error.code === "PGRST202" || /function|schema cache/i.test(res.error.message ?? ""))) res = await supabase.rpc("ws_create", base);
  const { data, error } = res;
  if (error || !data) return { error: kind === "activity" && error && /function|schema cache|PGRST202/i.test(`${error.code} ${error.message}`) ? "Aktivitas jenis ini aktif setelah SQL 038 dijalankan." : dbError(error, "Gagal membuat aktivitas. Coba lagi.") };
  // Bagian awal (mis. Kajian rutin, Konsumsi & tempat, Kas & infaq).
  const sections = f.getAll("section").map((x) => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, 8);
  if (sections.length) await supabase.from("ws_sections").insert(sections.map((n, i) => ({ workspace_id: data, name: n, sort: i })));
  const client = str(f, "client_name", 120);
  const pic = str(f, "pic_name", 80);
  let money = false;
  if (kind === "project" && (value > 0 || client || pic || wa)) {
    const type = str(f, "client_type");
    // Gagal diam-diam bila SQL 033 belum dijalankan: ruang kerjanya tetap jadi.
    const { error: e } = await supabase
      .from("ws_deals")
      .upsert({ workspace_id: data, client_type: ["instansi", "client", "kolaborator"].includes(type) ? type : "client", client_name: client || null, pic_name: pic || null, pic_wa: wa, value }, { onConflict: "workspace_id" });
    money = !e;
  }
  refresh();
  if (kind === "project") revalidatePath("/keuangan", "layout");
  redirect(money ? `/tim/${data}?tab=keuangan&baru=1` : `/tim/${data}?tab=anggota&baru=1`);
}

export async function updateWorkspace(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const id = str(f, "id");
  const name = str(f, "name", 60);
  const end = str(f, "end_date");
  if (!isId(id) || !name) return { error: "Nama wajib diisi." };
  const { supabase } = await me();
  const kind = kindOf(f);
  const act = f.has("act_field") ? { icon: iconOf(f), kind_label: str(f, "kind_label", 30) || null, level_label: str(f, "level_label", 30) || null } : {};
  const { error } = await supabase
    .from("workspaces")
    .update({
      name,
      kind,
      description: str(f, "description", 300) || null,
      end_date: hasEnd(kind) && isDate(end) ? end : null,
      ...(f.has("dream_id") ? { dream_id: isId(str(f, "dream_id")) ? str(f, "dream_id") : null } : {}),
      ...(f.has("proof_field") ? { require_proof: f.get("require_proof") === "on" } : {}),
      ...act,
    })
    .eq("id", id);
  if (error) return { error: kind === "activity" && /kind_check|violates check/i.test(error.message ?? "") ? "Jenis Aktivitas aktif setelah SQL 038 dijalankan." : dbError(error, "Gagal menyimpan.") };
  refresh(id);
  return { message: "Tersimpan ✓" };
}

export async function archiveWorkspace(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const { supabase } = await me();
  await supabase.from("workspaces").update({ archived: f.get("restore") !== "1" }).eq("id", id);
  refresh(id);
}

export async function resetInviteLink(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const code = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
  const { supabase } = await me();
  await supabase.from("workspaces").update({ invite_code: code }).eq("id", id);
  refresh(id);
}

/* ---------------- Anggota ---------------- */

export async function inviteByUsername(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const username = str(f, "username", 30).replace(/^@/, "");
  if (!username) return { error: "Tulis username EClub orang yang mau diundang." };
  const { supabase, uid } = await me();
  const { data: target, error } = await supabase.rpc("ws_invite", { p_ws: ws, p_username: username });
  if (error || !target) return { error: dbError(error, "Gagal mengundang. Coba lagi.") };
  const { data: w } = await supabase.from("workspaces").select("name").eq("id", ws).maybeSingle();
  await notifyTeam(ws, [target as string], uid, "Undangan bergabung", `Anda diundang bergabung ke ${w?.name ?? "sebuah aktivitas"} di EClub. Buka untuk menerima.`, "/tim");
  refresh(ws);
  return { message: `Undangan terkirim ke @${username}. Tunggu sampai diterima ya.` };
}

export async function respondInvite(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const accept = f.get("accept") === "1";
  const { supabase, uid } = await me();
  const { error } = await supabase.rpc("ws_respond", { p_ws: ws, p_accept: accept });
  if (!error && accept) {
    const { data: w } = await supabase.from("workspaces").select("name, owner_id").eq("id", ws).maybeSingle();
    const { data: p } = await supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle();
    if (w) await notifyTeam(ws, [w.owner_id], uid, "Undangan diterima", `${p?.full_name ?? "Anggota baru"} sudah bergabung ke ${w.name}.`, `/tim/${ws}?tab=anggota`);
  }
  refresh(ws);
  if (!error && accept) redirect(`/tim/${ws}`);
}

export async function joinByCode(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const code = str(f, "code", 20);
  const { supabase, uid } = await me();
  if (!uid) redirect(`/masuk?next=/gabung/${code}`);
  const { data: ws, error } = await supabase.rpc("ws_join", { p_code: code });
  if (error || !ws) return { error: dbError(error, "Gagal bergabung. Coba lagi.") };
  const { data: w } = await supabase.from("workspaces").select("name, owner_id").eq("id", ws).maybeSingle();
  const { data: p } = await supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle();
  if (w) await notifyTeam(ws as string, [w.owner_id], uid, "Anggota baru bergabung", `${p?.full_name ?? "Seseorang"} bergabung ke ${w.name} lewat link undangan.`, `/tim/${ws}?tab=anggota`);
  refresh(ws as string);
  const jar = await cookies();
  if (jar.get("eclub_next")?.value?.startsWith("/gabung/")) jar.delete("eclub_next");
  redirect(`/tim/${ws}?gabung=1`);
}

export async function setMemberRole(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const { supabase } = await me();
  await supabase.rpc("ws_set_role", { p_ws: ws, p_user: str(f, "user"), p_role: str(f, "role") });
  refresh(ws);
}

export async function removeMember(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const user = str(f, "user");
  const { supabase, uid } = await me();
  await supabase.rpc("ws_remove", { p_ws: ws, p_user: user });
  refresh(ws);
  if (user === uid) redirect("/tim");
}

/* ---------------- Tugas ---------------- */

/** Pekerjaan wajib punya poin (bila fitur poin aktif), penanggung jawab, dan deadline. */
function needed(f: FormData, assignee: string, due: string) {
  if (f.has("section_id") && !isId(str(f, "section_id"))) return "Pilih tahapan untuk tugas ini.";
  if (!isId(assignee)) return "Pilih siapa yang mengerjakan.";
  if (!due) return "Isi deadline tugas ini.";
  return null;
}

/** Kolom tugas dari SQL 025 (poin, penting, target). Hanya dikirim bila ada di form. */
function extra(f: FormData) {
  const o: Record<string, unknown> = {};
  if (f.has("section_id")) o.section_id = isId(str(f, "section_id")) ? str(f, "section_id") : null;
  if (f.has("goal_id")) o.goal_id = isId(str(f, "goal_id")) ? str(f, "goal_id") : null;
  if (f.has("important_field")) o.important = f.get("important") === "on";
  if (f.has("helpers_field")) o.helpers = helpersOf(f);
  // ACC atasan untuk tugas ini (SQL 066, mode "hanya tugas tertentu").
  if (f.has("acc_field")) o.need_approval = f.get("need_approval") === "on";
  return o;
}

/** Rekan yang ikut mengerjakan (SQL 028), tanpa penanggung jawab utama. */
function helpersOf(f: FormData) {
  const main = str(f, "assignee");
  return [...new Set(f.getAll("helpers").map(String).filter((x) => isId(x) && x !== main))].slice(0, 20);
}

/** @username di teks + orang yang dipilih dari saran @ (mention_ids) → id anggota aktif yang disebut. */
async function mentioned(supabase: Awaited<ReturnType<typeof createClient>>, ws: string, body: string, f?: FormData) {
  const names = [...new Set((body.toLowerCase().match(/@([a-z0-9_.]{3,20})/g) ?? []).map((m) => m.slice(1).replace(/\.+$/, "")))];
  const ids = new Set((f?.getAll("mention_ids") ?? []).map(String).filter(isId));
  if (!names.length && !ids.size) return [] as string[];
  const { data } = await supabase.rpc("ws_people", { p_ws: ws });
  return ((data ?? []) as { user_id: string; username: string | null; status?: string }[])
    .filter((p) => p.status !== "invited" && ((p.username && names.includes(p.username.toLowerCase())) || ids.has(p.user_id)))
    .map((p) => p.user_id);
}

const DUE_BEFORE = "Deadline tidak boleh sebelum tanggal mulai dikerjakan. Pilih tanggal yang sama atau sesudahnya.";

export async function addTask(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const title = str(f, "title", 160);
  const assignee = str(f, "assignee");
  const plan = str(f, "plan_date") || todayJakarta();
  const due = str(f, "due_date");
  if (!title) return { error: "Tulis nama tugasnya." };
  if (!isDate(plan) || (due && !isDate(due))) return { error: "Tanggal tidak valid." };
  const freq = freqOf(f);
  if (freq) return addRepeat(f, ws, title, assignee, plan, freq);
  if (due && due < plan) return { error: DUE_BEFORE };
  const need = needed(f, assignee, due);
  if (need) return { error: need };
  const { supabase, uid } = await me();
  const { data, error } = await supabase
    .from("ws_tasks")
    .insert({ workspace_id: ws, title, description: str(f, "description", 2000) || null, assignee_id: isId(assignee) ? assignee : null, created_by: uid, plan_date: plan, due_date: due || null, ...extra(f) })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.code === "42501") return { error: "Tidak bisa menambah tugas. Hanya pemilik/editor tim, dan paket Plus pemilik harus aktif." };
    return { error: dbError(error, "Gagal menyimpan tugas.") };
  }
  const to = [assignee, ...(f.has("helpers_field") ? helpersOf(f) : [])].filter((x) => isId(x) && x !== uid);
  if (to.length) {
    const { data: w } = await supabase.from("workspaces").select("name").eq("id", ws).maybeSingle();
    await notifyTeam(ws, to, uid, `Tugas baru · ${w?.name ?? "Tim"}`, title, `/tim/${ws}/tugas/${data.id}`);
  }
  return { message: "Tugas ditambahkan ✓", refresh: true };
}

export async function updateTask(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const id = str(f, "id");
  const title = str(f, "title", 160);
  const assignee = str(f, "assignee");
  const plan = str(f, "plan_date");
  const due = str(f, "due_date");
  if (!title) return { error: "Judul wajib diisi." };
  if (!isDate(plan) || (due && !isDate(due))) return { error: "Tanggal tidak valid." };
  const need = needed(f, assignee, due);
  if (need) return { error: need };
  const { supabase, uid } = await me();
  const { data: before } = await supabase.from("ws_tasks").select("*").eq("id", id).maybeSingle();
  // Data lama (mis. sudah "Lanjut besok" melewati deadline) tetap bisa disimpan selama tanggalnya tidak diubah.
  if (due && due < plan && (plan !== before?.plan_date || due !== before?.due_date)) return { error: DUE_BEFORE };
  const { error } = await supabase
    .from("ws_tasks")
    .update({ title, description: str(f, "description", 2000) || null, assignee_id: isId(assignee) ? assignee : null, plan_date: plan, due_date: due || null, ...extra(f) })
    .eq("id", id);
  if (error) return { error: dbError(error, "Gagal menyimpan.") };
  const freq = freqOf(f);
  let made = "";
  if (freq && before && !before.repeat_id) {
    const { data: its } = await supabase.from("ws_task_items").select("*").eq("task_id", id).order("sort").order("created_at");
    const ctx = await lineCtx(supabase, ws, plan);
    const { data: rule, error: re } = await supabase
      .from("ws_repeats")
      .insert({ ...ruleBase(f, ws, title, assignee), freq, days: daysOf(f, freq, plan), items: ((its ?? []) as TaskItem[]).map((i) => toLine(i, ctx)), start_date: plan, last_date: plan, created_by: uid })
      .select("id")
      .single();
    if (re || !rule) return { error: repeatError(re) };
    await supabase.from("ws_tasks").update({ repeat_id: rule.id, repeat_date: plan, due_date: due || plan }).eq("id", id);
    made = ` Sekarang jadi tugas rutin: ${ruleLabel({ freq, days: daysOf(f, freq, plan), start_date: plan })}.`;
  }
  const old = new Set<string>([before?.assignee_id, ...((before?.helpers as string[] | undefined) ?? [])].filter(Boolean));
  const fresh = [assignee, ...(f.has("helpers_field") ? helpersOf(f) : [])].filter((x) => isId(x) && x !== uid && !old.has(x));
  if (fresh.length) {
    const { data: w } = await supabase.from("workspaces").select("name").eq("id", ws).maybeSingle();
    await notifyTeam(ws, fresh, uid, `Tugas untuk Anda · ${w?.name ?? "Tim"}`, title, `/tim/${ws}/tugas/${id}`);
  }
  return { message: `Tersimpan ✓${made}`, refresh: true };
}

/* ---------------- Tugas Rutin (SQL 054) ---------------- */

const FREQS: RepeatFreq[] = ["daily", "days", "monthly"];
/** Pilihan "Ulangi" di form. "" = sekali saja. Nilai lama weekly → hari tertentu. */
function freqOf(f: FormData): RepeatFreq | null {
  if (!f.has("repeat_field")) return null;
  const v = str(f, "repeat");
  if (v === "weekly") return "days";
  return (FREQS as string[]).includes(v) ? (v as RepeatFreq) : null;
}
function daysOf(f: FormData, freq: RepeatFreq, start: string) {
  if (freq !== "days") return [];
  const d = [...new Set(f.getAll("repeat_days").map(Number).filter((n) => n >= 1 && n <= 7))].sort();
  return d.length ? d : [((new Date(`${start}T00:00:00Z`).getUTCDay() + 6) % 7) + 1];
}
function ruleBase(f: FormData, ws: string, title: string, assignee: string) {
  return {
    workspace_id: ws,
    title,
    description: str(f, "description", 2000) || null,
    assignee_id: isId(assignee) ? assignee : null,
    helpers: f.has("helpers_field") || f.has("helpers") ? helpersOf(f) : [],
    section_id: isId(str(f, "section_id")) ? str(f, "section_id") : null,
    goal_id: isId(str(f, "goal_id")) ? str(f, "goal_id") : null,
    important: f.get("important") === "on",
    ...(f.has("acc_field") ? { need_approval: f.get("need_approval") === "on" } : {}),
  };
}
function repeatError(e: { message?: string; code?: string } | null) {
  if (e && (e.code === "42P01" || /does not exist|schema cache/i.test(e.message ?? ""))) return "Tugas rutin aktif setelah SQL 054 dijalankan.";
  if (e?.code === "42501") return "Hanya pemilik/Pengelola yang bisa membuat tugas rutin, dan paket Plus pemilik harus aktif.";
  return dbError(e, "Gagal menyimpan tugas rutin.");
}

/** Tambah tugas dengan pilihan 🔁: simpan aturannya, lalu buat tugas hari ini bila jatuh hari ini. */
async function addRepeat(f: FormData, ws: string, title: string, assignee: string, start: string, freq: RepeatFreq): Promise<FormState> {
  if (!isId(assignee)) return { error: "Pilih siapa yang mengerjakan." };
  if (f.has("section_id") && !isId(str(f, "section_id"))) return { error: "Pilih tahapan untuk tugas ini." };
  const { supabase, uid } = await me();
  const days = daysOf(f, freq, start);
  const { error } = await supabase.from("ws_repeats").insert({ ...ruleBase(f, ws, title, assignee), freq, days, items: parseItems(str(f, "repeat_items", 4000)), start_date: start, created_by: uid });
  if (error) return { error: repeatError(error) };
  const { data: made } = await supabase.rpc("ws_repeat_run", { p_ws: ws });
  const to = [assignee, ...helpersOf(f)].filter((x) => isId(x) && x !== uid);
  if (to.length) {
    const { data: w } = await supabase.from("workspaces").select("name").eq("id", ws).maybeSingle();
    await notifyTeam(ws, to, uid, `🔁 Tugas rutin baru · ${w?.name ?? "Aktivitas"}`, `${title} · ${ruleLabel({ freq, days, start_date: start })}`, `/tim/${ws}?tab=tugas#rutin`);
  }
  refresh(ws);
  return { message: `Tugas rutin dibuat ✓ ${ruleLabel({ freq, days, start_date: start })}.${Number(made) > 0 ? " Tugas hari ini sudah muncul." : " Muncul otomatis di Hari ini sesuai jadwal."}` };
}

/** Ubah aturan tugas rutin (pemilik/Pengelola). */
export async function saveRepeat(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const id = str(f, "id");
  const title = str(f, "title", 160);
  const assignee = str(f, "assignee");
  const end = str(f, "end_date");
  const freq = freqOf(f) ?? "daily";
  if (!title) return { error: "Tulis nama tugasnya." };
  if (!isId(assignee)) return { error: "Pilih siapa yang mengerjakan." };
  if (end && !isDate(end)) return { error: "Tanggal berhenti tidak valid." };
  const { supabase } = await me();
  const { data: r } = await supabase.from("ws_repeats").select("start_date").eq("id", id).maybeSingle();
  if (!r) return { error: "Tugas rutin tidak ditemukan." };
  const base = ruleBase(f, ws, title, assignee);
  const items = parseItems(str(f, "repeat_items", 4000));
  const lateRaw = str(f, "late_days");
  const late = f.has("late_field") ? { late_days: lateRaw === "" ? null : Math.max(-1, Math.min(30, Math.trunc(Number(lateRaw)) || 0)) } : {};
  const { error } = await supabase
    .from("ws_repeats")
    .update({ ...base, ...late, workspace_id: undefined, goal_id: undefined, freq, days: daysOf(f, freq, r.start_date), items, end_date: end || null })
    .eq("id", id);
  if (error) return { error: repeatError(error) };
  if (f.get("apply_today") === "on") {
    const today = todayJakarta();
    const tid = await todayInstance(supabase, id, today);
    if (tid) {
      await supabase.from("ws_tasks").update({ title, description: base.description, assignee_id: base.assignee_id, helpers: base.helpers, section_id: base.section_id, important: base.important }).eq("id", tid);
      // Checklist ikut berubah; poin yang sudah dicentang tetap tercentang.
      await syncRepeatInstance(supabase, ws, tid, items);
    }
  }
  // Tenggat berubah → tugas yang sedang terlambat ikut disesuaikan (SQL 077).
  if (f.has("late_field")) await supabase.rpc("ws_repeat_late", { p_ws: ws });
  refresh(ws);
  revalidatePath(`/tim/${ws}/rutin/${id}`);
  return { message: "Tugas rutin disimpan ✓" };
}

/** Jeda / lanjutkan tugas rutin. */
export async function toggleRepeat(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const id = str(f, "id");
  const { supabase } = await me();
  const on = f.get("on") === "1";
  await supabase.from("ws_repeats").update(on ? { active: true, end_date: null } : { active: false }).eq("id", id);
  if (on) await supabase.rpc("ws_repeat_run", { p_ws: ws });
  refresh(ws);
  revalidatePath(`/tim/${ws}/rutin/${id}`);
}

/** Hapus aturan (hanya pemilik). Tugas yang sudah dibuat tetap ada sebagai tugas biasa. */
export async function deleteRepeat(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const { supabase } = await me();
  const { error } = await supabase.from("ws_repeats").delete().eq("id", str(f, "id"));
  refresh(ws);
  if (!error) redirect(`/tim/${ws}?tab=tugas#rutin`);
}

/** Selesai / buka lagi / lanjut besok / tutup. Pemberi tugas diberi tahu. */
export async function setTaskStatus(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const to = str(f, "to");
  const { supabase, uid } = await me();
  const { data: t } = await supabase.from("ws_tasks").select("*, workspaces(*)").eq("id", id).maybeSingle();
  if (!t) return;
  // Bukti selesai (SQL 028): link hasil kerja dan/atau rangkuman.
  const link = cleanLink(str(f, "proof_link", 500));
  const note = str(f, "proof_note", 2000);
  const proof = to === "done" && "proof_link" in t ? { ...(f.has("proof_link") ? { proof_link: link || null } : {}), ...(f.has("proof_note") ? { proof_note: note || null } : {}) } : {};
  const wsRow = t.workspaces as { name: string; owner_id: string; require_proof?: boolean; solo?: boolean; work_mode?: string } | null;
  // Pekerjaan Selesai (SQL 075): aktivitas bersama tim selesai lewat isian lengkap (catatan, bukti, uang),
  // bukan satu ketukan. Tombol cepat "Selesai" di daftar membuka isian itu. Aktivitas sendiri tetap satu ketukan.
  // Timer kerja (SQL 076): tugas tim baru bisa diselesaikan setelah ditekan "Mulai kerjakan" (atau poin pertama dicentang).
  if (to === "done" && t.status === "open" && !t.started_at && usesTaskTimer(wsRow)) {
    redirect(`/tim/${t.workspace_id}/tugas/${id}?pesan=${encodeURIComponent("Tekan Mulai kerjakan dulu, supaya waktu kerjanya tercatat")}`);
  }
  if (to === "done" && (t.status === "open" || t.status === "closed") && str(f, "finish") !== "1" && !wsRow?.solo) {
    redirect(`/tim/${t.workspace_id}/tugas/${id}?selesai=1#selesai`);
  }
  // Tugas dengan checklist baru bisa selesai setelah semua poin dicentang.
  let itemProof = false;
  if (to === "done" && t.status === "open") {
    const { data: its } = await supabase.from("ws_task_items").select("*").eq("task_id", id);
    const left = ((its ?? []) as TaskItem[]).filter(isPending).length;
    if (left > 0) redirect(`/tim/${t.workspace_id}/tugas/${id}?belum=${left}#checklist`);
    // Bukti per poin (SQL 068) sudah dihitung sebagai bukti tugas.
    itemProof = ((its ?? []) as TaskItem[]).some((i) => !!i.proof_value);
  }
  if (to === "done" && wsRow?.require_proof && !itemProof && !link && !note && !t.proof_link && !t.proof_note) {
    redirect(`/tim/${t.workspace_id}/tugas/${id}?selesai=1#selesai`);
  }
  // Uang dari tugas (SQL 070): "Ada uang masuk/keluar?" Wajib dijawab dulu bila aktivitas mengaturnya.
  const money = to === "done" && (t.status === "open" || t.status === "closed") && !t.fin_state ? await moneyAsk(supabase, t.workspace_id) : null;
  if (money?.ask === "must") {
    if (Object.keys(proof).length) await supabase.from("ws_tasks").update(proof).eq("id", id);
    redirect(`/tim/${t.workspace_id}/tugas/${id}?selesai=1#selesai`);
  }
  // Tugas yang jadwalnya besok/nanti tapi dimulai hari ini: jadwalnya ikut pindah ke hari ini
  // (sudah dikonfirmasi di layar: "Ini pekerjaan untuk …. Kerjakan hari ini?").
  const early = to === "start" && t.plan_date > todayJakarta() ? { plan_date: todayJakarta() } : {};
  const patch =
    to === "done"
      ? { status: "done", ...proof }
      : to === "start"
        ? { status: "open", started_at: new Date().toISOString(), ...early }
        : to === "open"
        ? { status: "open" }
        : to === "closed"
          ? { status: "closed" }
          : to === "tomorrow"
            ? { status: "open", plan_date: todayJakarta(1), followups: (t.followups ?? 0) + 1 }
            : to === "today"
              ? { status: "open", plan_date: todayJakarta() }
              : null;
  if (!patch) return;
  // Tugas rutin: besok sudah ada jadwalnya sendiri, jadi tidak bisa "Lanjut besok" (mencegah dobel).
  if (to === "tomorrow" && t.repeat_id) return;
  // Lanjut besok saat timer saya masih berjalan: timernya dihentikan dulu (Stop kerja), supaya jam kerja tidak terus terhitung.
  if (to === "tomorrow") await stopMyTimer(supabase, id);
  const { error } = await supabase.from("ws_tasks").update(patch).eq("id", id);
  // Lokasi kerja (SQL 182): belum di lokasi, tugasnya tidak jadi dimulai.
  if (error && to === "start" && error.code === "P0001") redirect(`/tim/${t.workspace_id}/tugas/${id}?pesan=${encodeURIComponent(error.message)}`);
  // Timer kerja (SQL 076): "Mulai kerjakan" menyalakan timer saya. Dari daftar → buka tugasnya supaya timer terlihat.
  if (!error && to === "start") {
    const { error: te } = await supabase.rpc("ws_time_start", { p_task: id });
    refresh(t.workspace_id);
    revalidatePath(`/tim/${t.workspace_id}/tugas/${id}`);
    // ?sambung=… : pop-up "Mulai shift juga?" bila orangnya terjadwal shift (components/shift/bridge.tsx).
    if (!te && (str(f, "go") === "1" || !wsRow?.solo)) redirect(`/tim/${t.workspace_id}/tugas/${id}?pesan=${encodeURIComponent("Timer mulai berjalan ⏱️")}${wsRow?.solo ? "" : `&sambung=mulai-${t.workspace_id}`}`);
    return;
  }
  // ACC atasan (SQL 066): kalau masuk "Menunggu ACC", yang dikabari atasannya saja.
  const waiting = !error && to === "done" && (await notifyAcc(id));
  if (!error && !waiting && (to === "done" || to === "tomorrow")) {
    const w = wsRow;
    const { data: p } = await supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle();
    const who = p?.full_name ?? "Anggota";
    await notifyTeam(
      t.workspace_id,
      [t.created_by, w?.owner_id, t.assignee_id, ...((t.helpers as string[] | undefined) ?? [])],
      uid,
      to === "done" ? `✅ Tugas selesai · ${w?.name ?? "Tim"}` : `⏭️ Dilanjut besok · ${w?.name ?? "Tim"}`,
      `${who}: ${t.title}${to === "done" && (link || note) ? ` · Bukti: ${(note || link).slice(0, 80)}` : ""}`,
      `/tim/${t.workspace_id}/tugas/${id}`,
    );
  }
  refresh(t.workspace_id);
  revalidatePath(`/tim/${t.workspace_id}/tugas/${id}`);
  // "Ditanya saja": tugas tetap selesai, lalu pertanyaan uang ditampilkan.
  if (!error && money) redirect(`/tim/${t.workspace_id}/tugas/${id}?uang=1#uang`);
}

/**
 * "Pekerjaan Selesai" (SQL 075): satu isian lengkap sebelum tugas selesai / diajukan ACC.
 * Isi: catatan pengerjaan, bukti (link/upload), jawaban "ada uang masuk/keluar?", dan tindak lanjut (SQL 120).
 */
export async function finishTask(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const id = str(f, "id");
  if (!isId(id)) return { error: "Tugas tidak ditemukan." };
  const { supabase, uid } = await me();
  const { data: t } = await supabase.from("ws_tasks").select("*, workspaces(*)").eq("id", id).maybeSingle();
  if (!t) return { error: "Tugas ini sudah tidak ada." };
  if (t.status === "review") return { error: "Tugas ini sudah dikirim dan sedang menunggu ACC atasan." };
  if (t.status === "done") return { error: "Tugas ini sudah selesai." };
  if (t.status === "open" && !t.started_at && usesTaskTimer(t.workspaces as { solo?: boolean; work_mode?: string } | null)) return { error: "Tekan Mulai kerjakan dulu, supaya waktu kerjanya tercatat." };
  const w = t.workspaces as { require_proof?: boolean } | null;
  const link = cleanLink(str(f, "proof_link", 500));
  const note = str(f, "proof_note", 2000);
  const { data: its } = await supabase.from("ws_task_items").select("*").eq("task_id", id);
  const items = (its ?? []) as TaskItem[];
  const left = items.filter(isPending).length;
  // Status per poin (SQL 125): poin yang belum dicentang boleh asal masing-masing sudah dipilih kelanjutannya.
  const rows = left > 0 && f.has("points") ? readPoints(f) : null;
  if (left > 0 && !rows) return { error: `Masih ada ${left} poin checklist yang belum dicentang.` };
  if (left === 0 && checkable(items).length > 0 && items.some((i) => i.outcome) && !items.some((i) => i.done)) return { error: "Belum ada poin yang dikerjakan, jadi kartu ini belum bisa ditandai selesai." };
  const itemProof = items.some((i) => !!i.proof_value);
  if (w?.require_proof && !itemProof && !link && !note) return { error: "Aktivitas ini meminta bukti. Isi catatan pengerjaan atau upload/link bukti dulu." };
  // Tindak lanjut (SQL 120): diperiksa dulu, disimpan setelah uangnya beres.
  const next = readFollowupRows(String(f.get("followups") ?? ""));
  if (next.some((r) => (r.user && !isId(r.user)) || (r.due && !isDate(r.due)))) return { error: "Periksa lagi orang dan deadline di tindak lanjut." };
  // Uang masuk/keluar (SQL 070).
  const money = !t.fin_state ? await moneyAsk(supabase, t.workspace_id) : null;
  if (money?.ask === "must" && !["yes", "none"].includes(str(f, "money"))) return { error: "Jawab dulu: ada uang masuk/keluar dari tugas ini?" };
  if (rows) {
    const sent = await submitPoints(supabase, id, rows, true);
    if (sent.error) return { error: sent.error };
  }
  if (money) {
    const dir = str(f, "money");
    if (dir === "yes") {
      const { rows, error: bad } = readMoneyRows(String(f.get("money_items") ?? ""));
      if (bad) return { error: bad };
      const { error } = await reportMoney(supabase, { ws: t.workspace_id, task: id, items: rows });
      if (error) return { error: error.code === "P0001" && error.message ? error.message : "Gagal mencatat uang. Coba lagi." };
    } else if (dir === "none" || money.ask !== "must") {
      await supabase.rpc("ws_task_fin_none", { p_task: id });
    } else {
      return { error: "Jawab dulu: ada uang masuk/keluar dari tugas ini?" };
    }
  }
  const saved = await saveFollowups(supabase, uid, t.workspace_id, id, next);
  if (saved.error) return { error: saved.error };
  const fd = new FormData();
  fd.set("id", id);
  fd.set("to", "done");
  fd.set("finish", "1");
  fd.set("proof_link", link);
  fd.set("proof_note", note);
  await setTaskStatus(fd);
  const { data: after } = await supabase.from("ws_tasks").select("status").eq("id", id).maybeSingle();
  const later = rows?.filter((r) => r.do === "later" || r.do === "handed").length ?? 0;
  const msg = after?.status === "review" ? "Terkirim ke atasan untuk di-ACC ✓" : later ? `Pekerjaan selesai ✓ ${later} poin masuk ke pekerjaan berikutnya` : next.length ? `Pekerjaan selesai ✓ ${next.length} tindak lanjut tersimpan` : "Pekerjaan selesai ✓";
  // Timer kerja (SQL 076): halaman tugas menampilkan rangkuman "Anda mengerjakan … selama …".
  // Kata-kata semangat acak (lib/praise.ts) dipilih di HP lewat ?pujian=.
  redirect(`/tim/${t.workspace_id}/tugas/${id}?pesan=${encodeURIComponent(msg)}&pujian=${after?.status === "review" ? "tugas_acc" : "tugas"}&rangkuman=1&sambung=beres-${t.workspace_id}#waktu`);
}

/** Pertanyaan uang aktif untuk aktivitas ini? (null bila tidak / SQL 070 belum dijalankan) */
async function moneyAsk(supabase: Db, ws: string): Promise<WsMoney | null> {
  const { data, error } = await supabase.rpc("ws_fin_info", { p_ws: ws });
  if (error || !data) return null;
  const m = data as WsMoney;
  return moneyOn(m) ? m : null;
}

/* ---------------- Hapus: pemilik langsung, Pengelola minta izin (SQL 052) ---------------- */

const DEL = {
  task: { table: "ws_tasks", col: "title", label: "tugas" },
  section: { table: "ws_sections", col: "name", label: "tahapan" },
  goal: { table: "ws_goals", col: "title", label: "target" },
} as const;
type DelKind = keyof typeof DEL;
const delKind = (f: FormData): DelKind => (str(f, "kind") in DEL ? (str(f, "kind") as DelKind) : "task");
const delUrl = (k: DelKind, ws: string, id: string) => (k === "task" ? `/tim/${ws}/tugas/${id}` : k === "goal" ? `/tim/${ws}?tab=target` : `/tim/${ws}?tab=tugas`);

/** Benar-benar menghapus (dipanggil hanya untuk pemilik). Target "dihapus" = dibatalkan. */
async function hardDelete(supabase: Awaited<ReturnType<typeof createClient>>, k: DelKind, id: string) {
  if (k === "goal") await supabase.from("ws_goals").update({ status: "dropped", delete_requested_by: null, delete_requested_at: null }).eq("id", id);
  else await supabase.from(DEL[k].table).delete().eq("id", id);
}

/** Pemilik: hapus langsung. Pengelola: kirim permintaan izin hapus ke pemilik. Mengembalikan true bila terhapus. */
async function deleteOrAsk(k: DelKind, ws: string, id: string) {
  const { supabase, uid } = await me();
  const { data: w } = await supabase.from("workspaces").select("name, owner_id").eq("id", ws).maybeSingle();
  if (!w) return false;
  if (w.owner_id === uid) {
    await hardDelete(supabase, k, id);
    refresh(ws);
    return true;
  }
  const { data: row } = await supabase.from(DEL[k].table).update({ delete_requested_by: uid, delete_requested_at: new Date().toISOString() }).eq("id", id).select(DEL[k].col).maybeSingle();
  if (row) {
    const { data: p } = await supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle();
    const name = (row as Record<string, string>)[DEL[k].col];
    await notifyTeam(ws, [w.owner_id], uid, `🗑️ Minta izin hapus ${DEL[k].label} · ${w.name}`, `${p?.full_name ?? "Pengelola"} ingin menghapus ${DEL[k].label}: ${name}. Setujui atau tolak.`, delUrl(k, ws, id));
  }
  refresh(ws);
  return false;
}

/**
 * Hapus tugas (pemilik) atau minta izin hapus (Pengelola). Tidak memakai redirect dari server:
 * tombol di klien yang memindahkan halaman + menampilkan pesan, supaya selalu ada respons.
 */
export async function deleteTask(f: FormData): Promise<{ deleted: boolean; error?: string }> {
  if (isDemoMode) return { deleted: false, error: DEMO };
  const ws = str(f, "ws");
  const id = str(f, "id");
  try {
    const deleted = await deleteOrAsk("task", ws, id);
    if (!deleted) revalidatePath(`/tim/${ws}/tugas/${id}`);
    return { deleted };
  } catch {
    return { deleted: false, error: "Gagal menghapus. Periksa koneksi lalu coba lagi." };
  }
}

/** Pemilik menyetujui / menolak permintaan hapus. Pengelola juga bisa membatalkan permintaannya sendiri. */
export async function decideDelete(f: FormData) {
  if (isDemoMode) return;
  const k = delKind(f);
  const ws = str(f, "ws");
  const id = str(f, "id");
  const ok = str(f, "ok") === "1";
  const { supabase, uid } = await me();
  const [{ data: w }, { data: r }] = await Promise.all([
    supabase.from("workspaces").select("name, owner_id").eq("id", ws).maybeSingle(),
    supabase.from(DEL[k].table).select(`${DEL[k].col}, delete_requested_by`).eq("id", id).maybeSingle(),
  ]);
  const row = r as Record<string, string | null> | null;
  const by = row?.delete_requested_by;
  if (!w || !row || !by) return;
  const owner = w.owner_id === uid;
  if (!owner && by !== uid) return;
  const name = row[DEL[k].col] ?? "";
  if (owner && ok) {
    await hardDelete(supabase, k, id);
    await notifyTeam(ws, [by], uid, `✅ ${DEL[k].label[0].toUpperCase()}${DEL[k].label.slice(1)} dihapus · ${w.name}`, `Pemilik menyetujui penghapusan: ${name}`, `/tim/${ws}`);
    refresh(ws);
    if (k === "task") redirect(`/tim/${ws}?pesan=${encodeURIComponent("Tugas sudah dihapus")}`);
    return;
  }
  await supabase.from(DEL[k].table).update({ delete_requested_by: null, delete_requested_at: null }).eq("id", id);
  if (owner) await notifyTeam(ws, [by], uid, `↩️ Tidak jadi dihapus · ${w.name}`, `Pemilik ingin ${DEL[k].label} ini tetap ada: ${name}`, delUrl(k, ws, id));
  refresh(ws);
  if (k === "task") revalidatePath(`/tim/${ws}/tugas/${id}`);
}

/* ---------------- Komentar ---------------- */

export async function addComment(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const task = str(f, "task");
  const body = str(f, "body", 1000);
  if (!body) return { error: "Tulis komentarnya dulu." };
  const { supabase, uid } = await me();
  const { error } = await supabase.from("ws_comments").insert({ workspace_id: ws, task_id: task, user_id: uid, body });
  if (error) return { error: dbError(error, "Gagal mengirim komentar.") };
  const [{ data: t }, { data: others }, { data: p }] = await Promise.all([
    supabase.from("ws_tasks").select("*").eq("id", task).maybeSingle(),
    supabase.from("ws_comments").select("user_id").eq("task_id", task).limit(50),
    supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle(),
  ]);
  if (t) {
    const name = p?.full_name ?? "Anggota";
    const tagged = (await mentioned(supabase, ws, body, f)).filter((x) => x !== uid);
    const to = [t.assignee_id, ...((t.helpers as string[] | undefined) ?? []), t.created_by, ...((others ?? []) as { user_id: string }[]).map((o) => o.user_id)].filter((x) => x && !tagged.includes(x));
    if (tagged.length) await notifyTeam(ws, tagged, uid, `🔔 ${name} menyebut Anda`, `${t.title}: ${body.slice(0, 120)}`, `/tim/${ws}/tugas/${task}`, `sebut-${Date.now()}`);
    if (to.length) await notifyTeam(ws, to, uid, `💬 ${name} berkomentar`, `${t.title}: ${body.slice(0, 120)}`, `/tim/${ws}/tugas/${task}`);
  }
  return { message: "ok", refresh: true };
}

export async function deleteComment(f: FormData) {
  if (isDemoMode) return;
  const { supabase } = await me();
  await supabase.from("ws_comments").delete().eq("id", str(f, "id"));
  revalidatePath(`/tim/${str(f, "ws")}/tugas/${str(f, "task")}`);
}

/* ---------------- Pemberitahuan & username ---------------- */

export async function readAllNotices() {
  if (isDemoMode) return;
  const { supabase, uid } = await me();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", uid).is("read_at", null);
  revalidatePath("/", "layout");
}

/** Daftar pemberitahuan untuk pop-up lonceng (sumber data sama dengan halaman Aktivitas). */
export async function myNotices(): Promise<import("@/lib/team").Notice[]> {
  const { getNotices } = await import("@/lib/team");
  return getNotices(20);
}

/** Tandai satu pemberitahuan dibaca (saat diklik). Baris gabungan: semua yang serupa ikut dibaca. */
export async function readNotice(id: string | string[]) {
  const ids = (Array.isArray(id) ? id : [id]).filter((x) => typeof x === "string" && isId(x)).slice(0, 100);
  if (isDemoMode || !ids.length) return;
  const { supabase, uid } = await me();
  const now = new Date().toISOString();
  await supabase.from("notifications").update({ read_at: now }).in("id", ids).eq("user_id", uid).is("read_at", null);
  // Yang serupa tapi lebih lama (di luar daftar) ikut dibaca, supaya angka lonceng tidak tertinggal.
  const { data: n } = await supabase.from("notifications").select("title, url").eq("id", ids[0]).eq("user_id", uid).maybeSingle();
  if (n?.title) {
    const q = supabase.from("notifications").update({ read_at: now }).eq("user_id", uid).eq("title", n.title).is("read_at", null);
    await (n.url ? q.eq("url", n.url) : q.is("url", null));
  }
  revalidatePath("/", "layout");
}

/**
 * Hapus pemberitahuan yang digeser. Yang serupa (judul + tujuan sama) ikut terhapus sampai waktu `until`, jadi kabar yang
 * datang sesudah daftar dibuka tidak ikut hilang. Barisnya disembunyikan (resolved_at, SQL 153), bukan dibuang, karena
 * pengingat stok menipis masih menengoknya. Tugas, uang, dan bukti tidak disentuh.
 */
export async function deleteNotices(items: { title: string; url: string | null; until: string; unread: boolean }[]): Promise<{ error?: string }> {
  if (isDemoMode) return { error: DEMO };
  const list = (Array.isArray(items) ? items : []).filter((n) => typeof n?.title === "string" && typeof n.until === "string" && !Number.isNaN(Date.parse(n.until))).slice(0, 100);
  if (!list.length) return {};
  const { supabase, uid } = await me();
  const now = new Date().toISOString();
  const res = await Promise.all(list.map(async (n) => {
    const same = <Q extends { eq(c: string, v: string): Q; lte(c: string, v: string): Q; is(c: string, v: null): Q }>(q: Q) => {
      const s = q.eq("user_id", uid).eq("title", n.title).lte("created_at", n.until);
      return n.url ? s.eq("url", String(n.url)) : s.is("url", null);
    };
    const r = await same(supabase.from("notifications").update({ read_at: now, resolved_at: now }));
    // SQL 153 belum dijalankan: hapus barisnya.
    return r.error && ["PGRST204", "42703"].includes(r.error.code) ? same(supabase.from("notifications").delete()) : r;
  }));
  // Angka lonceng hanya berubah bila ada yang belum dibaca.
  if (list.some((n) => n.unread)) revalidatePath("/", "layout");
  return res.some((r) => r.error) ? { error: "Gagal menghapus." } : {};
}

/** Versi tanpa form untuk tombol "Tandai semua dibaca" di pop-up. */
export async function readAllNoticesNow() {
  await readAllNotices();
}

export async function setUsername(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const { supabase } = await me();
  const { data, error } = await supabase.rpc("set_my_username", { p_username: str(f, "username", 30).replace(/^@/, "") });
  if (error) return { error: dbError(error, "Gagal menyimpan username.") };
  revalidatePath("/profile");
  revalidatePath("/tim");
  return { message: `Username Anda sekarang @${data}` };
}

/* ---------------- Putaran 2: poin, jadwal ulang, arsip, hasil, target ---------------- */

export async function addSection(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const names = String(f.get("name") ?? "")
    .split(",")
    .map((n) => n.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 10);
  if (!names.length) return { error: "Tulis nama tahapannya, mis. Melengkapi dokumen." };
  const { supabase } = await me();
  const { count } = await supabase.from("ws_sections").select("id", { count: "exact", head: true }).eq("workspace_id", ws).eq("archived", false);
  if ((count ?? 0) + names.length > 30) return { error: "Maksimal 30 bagian per aktivitas. Hapus yang sudah selesai." };
  const { error } = await supabase.from("ws_sections").insert(names.map((name, i) => ({ workspace_id: ws, name, sort: (count ?? 0) + i })));
  if (error) return { error: error.code === "42P01" ? "Fitur tahapan aktif setelah SQL 025 dijalankan." : dbError(error, "Gagal menyimpan tahapan.") };
  refresh(ws);
  return { message: "Tahapan ditambahkan ✓" };
}

export async function renameSection(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const name = str(f, "name", 40);
  if (!name) return;
  const { supabase } = await me();
  await supabase.from("ws_sections").update({ name }).eq("id", str(f, "id"));
  refresh(ws);
}

/**
 * Atur urutan area kerja / tahapan: naik, turun, atau paling atas (prioritas).
 * Semua urutan ditulis ulang 0..n supaya rapi.
 */
export async function moveSection(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const id = str(f, "id");
  const dir = str(f, "dir");
  const { supabase } = await me();
  const { data } = await supabase.from("ws_sections").select("id, sort").eq("workspace_id", ws).eq("archived", false).order("sort").order("created_at");
  const ids = ((data ?? []) as { id: string }[]).map((x) => x.id);
  const i = ids.indexOf(id);
  if (i < 0) return;
  ids.splice(i, 1);
  const at = dir === "top" ? 0 : dir === "up" ? Math.max(0, i - 1) : dir === "bottom" ? ids.length : Math.min(ids.length, i + 1);
  ids.splice(at, 0, id);
  await Promise.all(ids.map((sid, n) => supabase.from("ws_sections").update({ sort: n }).eq("id", sid)));
  refresh(ws);
}

/** Pemilik: jam kerja aktivitas ini (SQL 137). task = Mulai kerjakan per tugas, shift = dari Mulai shift, none = tanpa jam kerja. */
export async function setWorkMode(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const mode = str(f, "mode");
  if (!isId(ws) || !["task", "shift", "none"].includes(mode)) return;
  const { supabase } = await me();
  const { error } = await supabase.from("workspaces").update({ work_mode: mode }).eq("id", ws);
  refresh(ws);
  redirect(`/tim/${ws}?tab=pengaturan&pesan=${encodeURIComponent(error ? "Gagal menyimpan. Sudah jalankan SQL 137?" : "Jam kerja tersimpan ✓")}#mode-jam`);
}

/** Pemilik: setelah berapa jam timer yang terus berjalan diingatkan ke HP (SQL 097). 0 = mati. */
export async function setTimerAlert(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const h = Math.round(Number(str(f, "hours")));
  if (!Number.isFinite(h) || h < 0 || h > 11) return;
  const { supabase } = await me();
  const { error } = await supabase.from("workspaces").update({ timer_alert_hours: h }).eq("id", ws);
  refresh(ws);
  redirect(`/tim/${ws}?tab=pengaturan&pesan=${encodeURIComponent(error ? "Gagal menyimpan. Sudah jalankan SQL 097?" : "Pengingat timer tersimpan ✓")}#pengingat-timer`);
}

/** Pemilik: kapan tugas yang selesai pindah ke Arsip (SQL 076). */
export async function setAutoArchive(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const mode = str(f, "mode");
  if (!["next", "now", "off"].includes(mode)) return;
  const { supabase } = await me();
  const { error } = await supabase.from("workspaces").update({ auto_archive: mode }).eq("id", ws);
  if (!error && mode !== "off") await supabase.rpc("ws_tidy", { p_ws: ws });
  refresh(ws);
  redirect(`/tim/${ws}?tab=pengaturan&pesan=${encodeURIComponent(error ? "Gagal menyimpan. Sudah jalankan SQL 076?" : "Pengaturan arsip tersimpan ✓")}#arsip`);
}

/** Stop kerja (SQL 097); sebelum SQL 097 dijalankan = sama dengan Jeda. */
async function stopMyTimer(supabase: Awaited<ReturnType<typeof me>>["supabase"], id: string) {
  const { error } = await supabase.rpc("ws_time_stop", { p_task: id });
  if (error) return supabase.rpc("ws_time_pause", { p_task: id });
  return { error: null };
}

/** Masih ada yang belum beres di tugas ini, dan hari ini belum saya laporkan? */
async function askUnfinished(supabase: Awaited<ReturnType<typeof me>>["supabase"], ws: string, task: string, uid: string) {
  const [{ data: ok, error }, { data: perPoint }, { data: items }, { data: sent }] = await Promise.all([
    supabase.rpc("ws_unfinished_ok", { p_ws: ws }),
    supabase.rpc("ws_points_ok", { p_ws: ws }),
    supabase.from("ws_task_items").select("*").eq("task_id", task),
    supabase.from("ws_task_reports").select("id").eq("task_id", task).eq("user_id", uid).eq("report_date", todayJakarta()).limit(1),
  ]);
  if (error || sent?.length) return false;
  const points = checkable((items ?? []) as TaskItem[]);
  // Aktivitas sendiri (SQL 125): hanya ditawari bila ada poin yang belum beres.
  if (!ok) return !!perPoint && points.some(isPending);
  return points.length === 0 || points.some(isPending);
}

/** Timer kerja (SQL 076): jeda / stop / lanjutkan timer saya di satu tugas. */
export async function taskTimer(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const op = str(f, "op");
  const { supabase, uid } = await me();
  const { data: t } = await supabase.from("ws_tasks").select("workspace_id, plan_date, status").eq("id", id).maybeSingle();
  if (!t) return;
  const { error } =
    op === "pause" ? await supabase.rpc("ws_time_pause", { p_task: id }) : op === "stop" ? await stopMyTimer(supabase, id) : await supabase.rpc("ws_time_start", { p_task: id });
  // Lanjut kerjakan tugas yang sudah dipindah ke besok: jadwalnya kembali ke hari ini (sudah dikonfirmasi di layar).
  if (!error && op === "start" && t.status === "open" && t.plan_date > todayJakarta()) await supabase.from("ws_tasks").update({ plan_date: todayJakarta() }).eq("id", id);
  refresh(t.workspace_id);
  revalidatePath(`/tim/${t.workspace_id}/tugas/${id}`);
  const msg = error
    ? error.code === "P0001"
      ? error.message
      : "Timer aktif setelah SQL 076 dijalankan."
    : op === "pause"
      ? "Timer dijeda ⏸"
      : op === "stop"
        ? "Kerja dihentikan ⏹ Lanjutkan nanti atau besok."
        : "Timer berjalan lagi ⏱️";
  // Stop kerja padahal belum beres: tawarkan lapor belum selesai (SQL 124), sekali sehari per tugas.
  if (!error && op === "stop" && t.status === "open" && t.plan_date <= todayJakarta() && (await askUnfinished(supabase, t.workspace_id, id, uid))) {
    redirect(`/tim/${t.workspace_id}/tugas/${id}?lapor=1&sambung=selesai-${t.workspace_id}&pesan=${encodeURIComponent("Kerja dihentikan ⏹ Belum selesai? Beri tahu tim di sini.")}#lapor`);
  }
  // Jeda tidak menanyakan shift: orangnya hanya istirahat.
  const link = error || op === "pause" ? "" : `&sambung=${op === "stop" ? "selesai" : "mulai"}-${t.workspace_id}`;
  const back = str(f, "back", 300);
  if (back && safePath(back, "") === back) redirect(`${back}${back.includes("?") ? "&" : "?"}pesan=${encodeURIComponent(msg)}${link}`);
  redirect(`/tim/${t.workspace_id}/tugas/${id}?pesan=${encodeURIComponent(msg)}${link}#waktu`);
}

/** Hapus poin: pekerjaannya tetap ada, pindah ke "Tanpa tahapan". */
export async function deleteSection(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  await deleteOrAsk("section", ws, str(f, "id"));
}

/** Jadwal ulang (pemilik/admin): tugas pindah ke tanggal baru, penanggung jawab diberi tahu. */
export async function rescheduleTask(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const date = str(f, "date");
  if (!isDate(date)) return;
  const { supabase, uid } = await me();
  const { data: t } = await supabase.from("ws_tasks").select("workspace_id, title, due_date, assignee_id, followups").eq("id", id).maybeSingle();
  if (!t) return;
  const patch: Record<string, unknown> = { status: "open", plan_date: date, followups: (t.followups ?? 0) + 1 };
  if (t.due_date && t.due_date < date) patch.due_date = date;
  const { error } = await supabase.from("ws_tasks").update(patch).eq("id", id);
  if (!error) await notifyTeam(t.workspace_id, [t.assignee_id], uid, "📅 Tugas dijadwal ulang", `${t.title} → ${date.split("-").reverse().join("/")}`, `/tim/${t.workspace_id}/tugas/${id}`);
  refresh(t.workspace_id);
  revalidatePath(`/tim/${t.workspace_id}/tugas/${id}`);
}

/** Arsipkan / kembalikan satu tugas. Statusnya tetap tersimpan dan tetap dihitung di progres. */
export async function archiveTask(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const { supabase } = await me();
  await supabase.from("ws_tasks").update({ archived: f.get("restore") !== "1" }).eq("id", str(f, "id"));
  refresh(ws);
}

/** Arsipkan semua tugas yang sudah selesai / ditutup supaya daftar tetap rapi. */
export async function archiveFinished(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const { supabase } = await me();
  await supabase.from("ws_tasks").update({ archived: true }).eq("workspace_id", ws).in("status", ["done", "closed"]).eq("archived", false);
  refresh(ws);
}

/**
 * Pemilik: hasil tugas ini menambah tabungan mimpi? Uang dicatat masuk ke kantong pilihan (opsional sebagai pemasukan)
 * lalu ditandai untuk mimpi, sehingga tabungan mimpi bertambah. Atau "tidak".
 */
export async function saveTaskResult(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const id = str(f, "id");
  const ws = str(f, "ws");
  const { supabase } = await me();
  if (f.get("skip") === "1") {
    const { error } = await supabase.from("ws_tasks").update({ result_state: "skipped" }).eq("id", id);
    if (error) return { error: dbError(error, "Gagal menyimpan.") };
    refresh(ws);
    revalidatePath(`/tim/${ws}/tugas/${id}`);
    return { message: "Oke, dicatat tanpa tabungan." };
  }
  const amount = Number(String(f.get("amount") ?? "").replace(/[^\d]/g, ""));
  const pocketId = str(f, "pocket_id");
  const dreamId = str(f, "dream_id");
  if (!amount || amount <= 0) return { error: "Isi nominal yang ditabung." };
  const [{ data: pocket }, { data: dream }, { data: task }] = await Promise.all([
    supabase.from("fin_pockets").select("id, wallet").eq("id", pocketId).eq("archived", false).maybeSingle(),
    supabase.from("dreams").select("id, saved_amount").eq("id", dreamId).maybeSingle(),
    supabase.from("ws_tasks").select("title").eq("id", id).maybeSingle(),
  ]);
  if (!pocket) return { error: "Pilih kantong / rekening tempat uangnya disimpan." };
  if (!dream) return { error: "Pilih mimpi yang ingin ditabung." };
  let txId: string | null = null;
  if (f.get("as_income") === "on") {
    const { data: tx, error } = await supabase
      .from("fin_transactions")
      .insert({ kind: "in", wallet: pocket.wallet, pocket_id: pocket.id, category: pocket.wallet === "business" ? "penjualan" : "sampingan", amount, note: `Hasil tugas: ${task?.title ?? ""}`.slice(0, 200) })
      .select("id")
      .single();
    if (error) return { error: "Gagal mencatat pemasukan. Pastikan SQL keuangan sudah dijalankan." };
    txId = tx?.id ?? null;
  }
  const { error: fe } = await supabase.from("fin_dream_funds").insert({ dream_id: dream.id, pocket_id: pocket.id, amount, kind: "save", tx_id: txId });
  if (fe) return { error: "Gagal menyimpan tabungan. Pastikan SQL 023 sudah dijalankan." };
  await supabase.from("dreams").update({ saved_amount: Number(dream.saved_amount) + amount }).eq("id", dream.id);
  await supabase.from("ws_tasks").update({ result_state: "saved", result_amount: amount }).eq("id", id);
  for (const p of ["/keuangan", "/keuangan/kantong", "/goals", `/goals/${dream.id}`, `/tim/${ws}/tugas/${id}`]) revalidatePath(p);
  refresh(ws);
  return { message: "Tersimpan ✓ Tabungan mimpi Anda bertambah." };
}

export async function addGoal(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const title = str(f, "title", 120);
  const target = Number(String(f.get("target") ?? "").replace(/[^\d.]/g, "")) || null;
  const due = str(f, "due_date");
  if (!title) return { error: "Tulis targetnya, mis. Omzet bulan Maret." };
  const { supabase } = await me();
  const { error } = await supabase.from("ws_goals").insert({ workspace_id: ws, title, target_value: target, unit: str(f, "unit", 20) || null, due_date: isDate(due) ? due : null });
  if (error) return { error: error.code === "42501" ? "Hanya pemilik/editor tim yang bisa menambah target." : dbError(error, "Gagal menyimpan target.") };
  refresh(ws);
  return { message: "Target ditambahkan ✓" };
}

export async function updateGoal(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const { supabase } = await me();
  // Membatalkan target = menghapus: pemilik langsung, Pengelola minta izin (SQL 052).
  if (str(f, "status") === "dropped") {
    await deleteOrAsk("goal", ws, str(f, "id"));
    return;
  }
  const patch: Record<string, unknown> = {};
  if (f.has("current")) patch.current_value = Number(String(f.get("current") ?? "").replace(/[^\d.]/g, "")) || 0;
  if (f.has("status")) patch.status = ["active", "achieved", "dropped"].includes(str(f, "status")) ? str(f, "status") : "active";
  await supabase.from("ws_goals").update(patch).eq("id", str(f, "id"));
  refresh(ws);
}

/* ---------------- Putaran 3: checklist & diskusi ---------------- */

export async function addItem(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const task = str(f, "task");
  const head = str(f, "kind") === "head";
  const group = str(f, "group");
  const titles = String(f.get("title") ?? "")
    .split("\n")
    .map((t) => t.trim().slice(0, 158))
    .filter(Boolean)
    .slice(0, 20)
    // Judul grup disimpan sebagai "# Judul" → SQL 065 mengubahnya jadi is_heading.
    // Wajib bukti ditulis "(bukti: foto)" → SQL 068 mengubahnya jadi proof_kind.
    .map((t) => (head ? `# ${headText(t) || t}` : withProof(t, str(f, "proof_kind"))));
  if (!titles.length) return { error: head ? "Tulis judul grupnya dulu, mis. Konten." : "Tulis poinnya dulu." };
  const { supabase } = await me();
  const { data: cur } = await supabase.from("ws_task_items").select("*").eq("task_id", task).order("sort").order("created_at");
  const list = (cur ?? []) as { id: string; title: string; sort: number; is_heading?: boolean }[];
  // Tambah ke grup tertentu: sisipkan di akhir grup itu, lalu urutan semua poin dirapikan.
  const gi = isId(group) ? list.findIndex((x) => x.id === group) : -1;
  let at = list.length;
  if (gi >= 0 && !head) {
    at = gi + 1;
    while (at < list.length && !isHead(list[at])) at++;
  }
  const { data: made, error } = await supabase
    .from("ws_task_items")
    .insert(titles.map((title, i) => ({ task_id: task, workspace_id: ws, title, sort: at + i })))
    .select("id");
  if (error) return { error: error.code === "42P01" ? "Checklist aktif setelah SQL 026 dijalankan." : error.code === "42501" ? "Hanya penanggung jawab atau pemilik/Pengelola yang bisa menambah checklist." : dbError(error, "Gagal menyimpan.") };
  if (at < list.length) {
    const ids = [...list.slice(0, at).map((x) => x.id), ...((made ?? []) as { id: string }[]).map((x) => x.id), ...list.slice(at).map((x) => x.id)];
    await Promise.all(ids.map((id, i) => supabase.from("ws_task_items").update({ sort: i }).eq("id", id).eq("task_id", task)));
  }
  await syncRuleFromTask(supabase, task);
  return { message: "ok", refresh: true };
}

type Db = Awaited<ReturnType<typeof createClient>>;
const BEFORE_COLS = "status, title, created_by, assignee_id, helpers, workspaces(name, owner_id, require_proof)";
type Before = { status: string; title: string; created_by: string | null; assignee_id: string | null; helpers?: string[] | null; workspaces: unknown } | null;

/**
 * Setelah poin dicentang: bila itu poin terakhir, tugas TIDAK otomatis selesai (SQL 075).
 * Yang mengerjakan langsung dibawa ke isian "Pekerjaan Selesai"; kalau yang mencentang orang lain (mis. di-CC),
 * penanggung jawabnya diberi kabar.
 */
async function afterTick(supabase: Db, uid: string, ws: string, task: string, before: Before) {
  if (before?.status !== "open") return;
  const { data: rest } = await supabase.from("ws_task_items").select("*").eq("task_id", task);
  const left = ((rest ?? []) as TaskItem[]).filter(isPending).length;
  if (left > 0) return;
  const w = before.workspaces as { name: string; owner_id: string } | null;
  const { data: after } = await supabase.from("ws_tasks").select("status").eq("id", task).maybeSingle();
  // Database lama (SQL 075 belum jalan) masih otomatis selesai: cukup kabari seperti dulu.
  if (after?.status === "review") {
    await notifyAcc(task);
    refresh(ws);
    return;
  }
  if (after?.status === "done") {
    refresh(ws);
    return;
  }
  const doer = uid === before.assignee_id || ((before.helpers as string[] | undefined) ?? []).includes(uid) || uid === w?.owner_id || !before.assignee_id;
  let manager = false;
  if (!doer) {
    const { data: m } = await supabase.from("workspace_members").select("role").eq("workspace_id", ws).eq("user_id", uid).maybeSingle();
    manager = m?.role === "admin" || m?.role === "owner";
  }
  if (doer || manager) redirect(`/tim/${ws}/tugas/${task}?selesai=1#selesai`);
  if (before.assignee_id) {
    const { data: p } = await supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle();
    await notifyTeam(
      ws,
      [before.assignee_id],
      uid,
      `☑ Checklist lengkap · ${w?.name ?? "Tim"}`,
      `${p?.full_name ?? "Anggota"} mencentang poin terakhir: ${before.title}. Tekan "Pekerjaan Selesai" untuk mengisi catatan & mengirim.`,
      `/tim/${ws}/tugas/${task}?selesai=1#selesai`,
    );
  }
}

/** Centang poin. Bila semua poin sudah dicentang, muncul isian "Pekerjaan Selesai" (SQL 075). */
export async function toggleItem(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const task = str(f, "task");
  const id = str(f, "id");
  const ticking = f.get("done") !== "1";
  const { supabase, uid } = await me();
  const { data: before } = await supabase.from("ws_tasks").select(BEFORE_COLS).eq("id", task).maybeSingle();
  const { error } = await supabase.from("ws_task_items").update({ done: ticking }).eq("id", id);
  revalidatePath(`/tim/${ws}/tugas/${task}`);
  revalidatePath(`/tim/${ws}`);
  revalidatePath("/today");
  revalidatePath("/dashboard");
  if (error && /sudah dipindah/i.test(error.message ?? "")) redirect(`/tim/${ws}/tugas/${task}?pesan=${encodeURIComponent(error.message)}#checklist`);
  // Poin wajib bukti (SQL 068): buka isian buktinya.
  if (error && /wajib bukti/i.test(error.message ?? "")) redirect(`/tim/${ws}/tugas/${task}?bukti=${id}#poin-${id}`);
  // Lokasi kerja (SQL 182): centang pertama = mulai kerja, jadi harus di lokasi.
  if (error && ticking && /lokasi kerja/i.test(error.message ?? "")) redirect(`/tim/${ws}/tugas/${task}?pesan=${encodeURIComponent(error.message)}#checklist`);
  if (!ticking || error) return;
  await markStarted(supabase, task);
  await afterTick(supabase, uid, ws, task, before as Before);
}

/** Isi bukti poin checklist (SQL 068) → poin otomatis tercentang. */
export async function proveItem(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const task = str(f, "task");
  const id = str(f, "id");
  const { supabase, uid } = await me();
  const { data: it } = await supabase.from("ws_task_items").select("*").eq("id", id).maybeSingle();
  if (!it) return { error: "Poin ini sudah tidak ada." };
  const kind = proofKindOf(it as TaskItem);
  if (!kind) return { error: "Poin ini tidak meminta bukti." };
  const chk = checkProof(kind, String(f.get("value") ?? ""));
  if (chk.error) return { error: chk.error };
  const { data: before } = await supabase.from("ws_tasks").select(BEFORE_COLS).eq("id", task).maybeSingle();
  const wasDone = !!(it as TaskItem).done;
  const { error } = await supabase.from("ws_task_items").update({ proof_value: chk.value, done: true }).eq("id", id);
  if (error) return { error: error.code === "42703" ? "Bukti per poin aktif setelah SQL 068 dijalankan." : error.code === "P0001" ? error.message : "Gagal menyimpan bukti. Coba lagi." };
  revalidatePath(`/tim/${ws}/tugas/${task}`);
  revalidatePath(`/tim/${ws}`);
  revalidatePath("/today");
  revalidatePath("/dashboard");
  if (!wasDone) {
    await markStarted(supabase, task);
    await afterTick(supabase, uid, ws, task, before as Before);
  }
  return { message: "Bukti tersimpan ✓" };
}

/** Poin checklist pertama dicentang → tugas dianggap "sedang dikerjakan" (SQL 073 juga melakukannya lewat trigger). */
async function markStarted(supabase: Db, task: string) {
  await supabase.from("ws_tasks").update({ started_at: new Date().toISOString() }).eq("id", task).eq("status", "open").is("started_at", null);
  // Timer kerja (SQL 076): lupa menekan Mulai? Centang pertama oleh yang mengerjakan menyalakan timernya.
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return;
  const { count, error } = await supabase.from("ws_time_logs").select("id", { count: "exact", head: true }).eq("task_id", task).eq("user_id", uid);
  if (!error && (count ?? 0) === 0) await supabase.rpc("ws_time_start", { p_task: task });
}

export async function deleteItem(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const task = str(f, "task");
  const { supabase } = await me();
  await supabase.from("ws_task_items").delete().eq("id", str(f, "id"));
  await syncRuleFromTask(supabase, task);
  revalidatePath(`/tim/${ws}/tugas/${task}`);
}

export async function postMessage(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const body = str(f, "body", 2000);
  if (!body) return { error: "Tulis pesannya dulu." };
  const { supabase, uid } = await me();
  const { error } = await supabase.from("ws_messages").insert({ workspace_id: ws, user_id: uid, body });
  if (error) return { error: error.code === "42P01" ? "Diskusi aktif setelah SQL 026 dijalankan." : dbError(error, "Gagal mengirim.") };
  const [{ data: w }, { data: p }, { data: m }] = await Promise.all([
    supabase.from("workspaces").select("name").eq("id", ws).maybeSingle(),
    supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle(),
    supabase.from("workspace_members").select("user_id").eq("workspace_id", ws).eq("status", "active"),
  ]);
  const tagged = (await mentioned(supabase, ws, body, f)).filter((x) => x !== uid);
  if (tagged.length) await notifyTeam(ws, tagged, uid, `🔔 ${p?.full_name ?? "Anggota"} menyebut Anda · ${w?.name ?? "Tim"}`, body.slice(0, 140), `/tim/${ws}?tab=diskusi`, `sebut-${Date.now()}`);
  const rest = ((m ?? []) as { user_id: string }[]).map((x) => x.user_id).filter((x) => !tagged.includes(x));
  if (rest.length) await notifyTeam(ws, rest, uid, `💬 ${w?.name ?? "Tim"}`, `${p?.full_name ?? "Anggota"}: ${body.slice(0, 140)}`, `/tim/${ws}?tab=diskusi`);
  revalidatePath(`/tim/${ws}`);
  return { message: "ok" };
}

export async function deleteMessage(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const { supabase } = await me();
  await supabase.from("ws_messages").delete().eq("id", str(f, "id"));
  revalidatePath(`/tim/${ws}`);
}

/** Atur poin checklist: CC ke anggota dan/atau deadline (SQL 028/064). Poin ber-CC muncul di Hari ini orangnya. */
export async function ccItem(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const task = str(f, "task");
  const user = str(f, "user");
  const date = str(f, "date");
  const { supabase, uid } = await me();
  const who = isId(user) ? user : null;
  // Wajib bukti per poin (SQL 068). Kosong = tidak wajib.
  const pk = str(f, "proof_kind");
  const proof = f.has("proof_kind") ? { proof_kind: isProofKind(pk) ? pk : null } : {};
  let { data: it, error } = await supabase
    .from("ws_task_items")
    .update({ assignee_id: who, plan_date: isDate(date) ? date : null, ...proof })
    .eq("id", str(f, "id"))
    .select("title")
    .maybeSingle();
  // Sebelum SQL 068: simpan CC & deadline saja.
  if (error?.code === "42703" || error?.code === "PGRST204")
    ({ data: it, error } = await supabase
    .from("ws_task_items")
    .update({ assignee_id: who, plan_date: isDate(date) ? date : null })
    .eq("id", str(f, "id"))
    .select("title")
    .maybeSingle());
  await syncRuleFromTask(supabase, task);
  if (!error && it && who && who !== uid) {
    const { data: t } = await supabase.from("ws_tasks").select("title").eq("id", task).maybeSingle();
    await notifyTeam(ws, [who], uid, "📋 Poin checklist untuk Anda", `${it.title}${isDate(date) ? ` · deadline ${date.slice(8, 10)}/${date.slice(5, 7)}` : ""} (tugas: ${t?.title ?? "Tim"})`, `/tim/${ws}/tugas/${task}`, `poin-${str(f, "id")}`);
  }
  revalidatePath(`/tim/${ws}/tugas/${task}`);
  revalidatePath("/today");
}

/* ---------------- Laporan Aktivitas (SQL 067) ---------------- */

/** Jadwal laporan otomatis: off / weekly (tiap Senin) / monthly (tiap tanggal 1). Hanya pemilik. */
export async function setReportEvery(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "ws");
  const every = str(f, "every");
  if (!isId(id) || !["off", "weekly", "monthly"].includes(every)) return;
  const { supabase, uid } = await me();
  await supabase.from("workspaces").update({ report_every: every }).eq("id", id).eq("owner_id", uid);
  revalidatePath(`/tim/${id}/laporan`);
  redirect(`/tim/${id}/laporan?jadwal=${every}`);
}
