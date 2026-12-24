"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { notifyTeam } from "@/lib/team-notify";
import { todayJakarta } from "@/lib/format";
import { toLine } from "@/lib/checklist";
import { syncRepeatInstance, syncRuleFromTask, todayInstance, upsertTemplate, lineCtx } from "@/lib/repeat-sync";
import type { FormState } from "./auth";

/* Checklist bisa diubah & diurutkan, dan template checklist / aktivitas (SQL 053). */

const DEMO = "Mode demo: data belum bisa disimpan.";
const NO_SQL = "Template aktif setelah SQL 053 dijalankan.";
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const missing = (e: { code?: string; message?: string } | null) => !!e && (e.code === "42P01" || /does not exist|schema cache/i.test(e.message ?? ""));

async function me() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, uid: user?.id ?? "" };
}

function refreshTask(ws: string, task?: string) {
  if (task) revalidatePath(`/tim/${ws}/tugas/${task}`);
  revalidatePath(`/tim/${ws}`, "layout");
  revalidatePath("/today");
}

const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86_400_000);

/* ---------------- Ubah & urutkan checklist ---------------- */

/** Simpan teks + urutan baru semua langkah sekaligus (dari mode "Ubah & urutkan"). */
export async function saveChecklist(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const task = str(f, "task");
  let rows: { id: string; title: string }[] = [];
  try {
    rows = (JSON.parse(String(f.get("items") ?? "[]")) as { id: string; title: string }[]).filter((r) => isId(r.id)).slice(0, 200);
  } catch {
    return { error: "Data tidak valid." };
  }
  if (rows.some((r) => !String(r.title ?? "").trim())) return { error: "Ada langkah yang masih kosong." };
  const { supabase } = await me();
  const res = await Promise.all(rows.map((r, i) => supabase.from("ws_task_items").update({ title: String(r.title).trim().slice(0, 160), sort: i }).eq("id", r.id).eq("task_id", task)));
  const bad = res.find((r) => r.error);
  if (bad?.error) return { error: bad.error.code === "P0001" ? bad.error.message : "Hanya penanggung jawab atau pemilik/Pengelola yang bisa mengubah checklist." };
  await syncRuleFromTask(supabase, task);
  refreshTask(ws, task);
  return { message: "Checklist disimpan ✓" };
}

/* ---------------- Template checklist ---------------- */

export async function saveChecklistTemplate(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const task = str(f, "task");
  const name = str(f, "name", 80);
  if (!name) return { error: "Beri nama templatenya, mis. Alur pesanan kaos." };
  const { supabase, uid } = await me();
  const { data: items } = await supabase.from("ws_task_items").select("*").eq("task_id", task).order("sort").order("created_at");
  // Pengaturan poin ikut tersimpan: bukti, CC, deadline (relatif tanggal tugas).
  const { data: tk } = await supabase.from("ws_tasks").select("plan_date").eq("id", task).maybeSingle();
  const ctx = await lineCtx(supabase, ws, (tk as { plan_date?: string } | null)?.plan_date);
  const titles = ((items ?? []) as { title: string; is_heading?: boolean; extra?: boolean }[]).filter((i) => !i.extra).map((i) => toLine(i, ctx));
  if (!titles.length) return { error: "Checklist masih kosong." };
  const { error, replaced } = await upsertTemplate(supabase, { owner_id: uid, workspace_id: ws, kind: "checklist", name, data: { items: titles } });
  if (error) return { error: missing(error) ? NO_SQL : "Gagal menyimpan template." };
  refreshTask(ws, task);
  return { message: replaced ? `Template "${name}" diperbarui ✓` : `Template "${name}" disimpan ✓` };
}

export async function applyChecklistTemplate(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const task = str(f, "task");
  const tpl = str(f, "template");
  if (!isId(tpl)) return { error: "Pilih templatenya dulu." };
  const { supabase } = await me();
  const { data: t, error: te } = await supabase.from("ws_templates").select("name, data, uses").eq("id", tpl).maybeSingle();
  if (te || !t) return { error: missing(te) ? NO_SQL : "Template tidak ditemukan." };
  const titles = (((t.data as { items?: string[] })?.items ?? []) as string[]).map((x) => String(x).trim().slice(0, 160)).filter(Boolean).slice(0, 100);
  const { count } = await supabase.from("ws_task_items").select("id", { count: "exact", head: true }).eq("task_id", task);
  const { error } = await supabase.from("ws_task_items").insert(titles.map((title, i) => ({ task_id: task, workspace_id: ws, title, sort: (count ?? 0) + i })));
  if (error) return { error: error.code === "42501" ? "Hanya penanggung jawab atau pemilik/Pengelola yang bisa menambah checklist." : "Gagal memakai template." };
  await supabase.from("ws_templates").update({ uses: (t.uses ?? 0) + 1 }).eq("id", tpl);
  await syncRuleFromTask(supabase, task);
  refreshTask(ws, task);
  return { message: `${titles.length} baris dari "${t.name}" ditambahkan ✓` };
}

/* ---------------- Template aktivitas ---------------- */

/** "daily" | "weekly" | "monthly" (lama) atau "days:1,3,5" (SQL 054) → aturan tugas rutin. */
function repeatOf(rep: string | null | undefined, start: string): { freq: "daily" | "days" | "monthly"; days: number[] } | null {
  if (!rep) return null;
  const [f, d] = rep.split(":");
  const startDay = ((new Date(`${start}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  if (f === "daily") return { freq: "daily", days: [] };
  if (f === "monthly") return { freq: "monthly", days: [] };
  if (f === "weekly") return { freq: "days", days: [startDay] };
  if (f === "days") {
    const days = [...new Set((d ?? "").split(",").map(Number).filter((n) => n >= 1 && n <= 7))];
    return { freq: "days", days: days.length ? days : [startDay] };
  }
  return null;
}

type TplTask = { t: string; d?: string | null; imp?: boolean; rep?: string | null; days?: number; items?: string[] };
type TplData = { sections: { name: string; tasks: TplTask[] }[] };

/** Simpan isi aktivitas (tahapan/bagian + tugas + checklist) sebagai template. Tanggal & orang tidak ikut. */
export async function saveActivityTemplate(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const name = str(f, "name", 80);
  if (!name) return { error: "Beri nama templatenya, mis. Event bulanan." };
  const { supabase, uid } = await me();
  const [{ data: secs }, { data: tasks }, { data: items }, rp] = await Promise.all([
    supabase.from("ws_sections").select("id, name").eq("workspace_id", ws).eq("archived", false).order("sort").order("created_at"),
    supabase.from("ws_tasks").select("*").eq("workspace_id", ws).neq("status", "closed").order("plan_date").order("created_at").limit(500),
    supabase.from("ws_task_items").select("*").eq("workspace_id", ws).order("sort").order("created_at").limit(5000),
    supabase.from("ws_repeats").select("*").eq("workspace_id", ws).eq("active", true),
  ]);
  type T = { id: string; title: string; description: string | null; important?: boolean; repeat?: string | null; section_id?: string | null; plan_date: string; due_date: string | null; archived?: boolean; repeat_id?: string | null; continues_id?: string | null; items?: string[] };
  // Tugas rutin (SQL 054) disimpan sekali sebagai aturannya, bukan tiap tugas hariannya.
  type R = { id: string; title: string; description: string | null; important: boolean; section_id: string | null; freq: string; days: number[]; items: string[]; start_date: string };
  const rules = ((rp.error ? [] : (rp.data ?? [])) as R[]).map(
    (r): T => ({ id: r.id, title: r.title, description: r.description, important: r.important, section_id: r.section_id, plan_date: r.start_date, due_date: r.start_date, repeat: `${r.freq}:${(r.days ?? []).join(",")}`, items: (r.items ?? []).map(String) }),
  );
  const live = [...((tasks ?? []) as T[]).filter((t) => !t.archived && !t.repeat_id && !t.continues_id), ...rules];
  const byTask: Record<string, string[]> = {};
  const ctx = await lineCtx(supabase, ws);
  const planOf = new Map(((tasks ?? []) as T[]).map((t) => [t.id, t.plan_date]));
  for (const i of (items ?? []) as { task_id: string; title: string; is_heading?: boolean }[]) (byTask[i.task_id] ??= []).push(toLine(i, { ...ctx, base: planOf.get(i.task_id) }));
  const toTpl = (t: T): TplTask => ({ t: t.title, d: t.description, imp: !!t.important, rep: t.repeat ?? null, days: t.due_date ? Math.max(0, daysBetween(t.plan_date, t.due_date)) : 7, items: t.items ?? byTask[t.id] ?? [] });
  const list = (secs ?? []) as { id: string; name: string }[];
  const data: TplData = {
    sections: [
      ...list.map((s) => ({ name: s.name, tasks: live.filter((t) => t.section_id === s.id).map(toTpl) })),
      { name: "", tasks: live.filter((t) => !t.section_id || !list.some((s) => s.id === t.section_id)).map(toTpl) },
    ].filter((s) => s.name || s.tasks.length),
  };
  if (!data.sections.length) return { error: "Aktivitas ini belum punya tahapan atau tugas untuk disimpan." };
  const { error, replaced } = await upsertTemplate(supabase, { owner_id: uid, workspace_id: ws, kind: "activity", name, data });
  if (error) return { error: missing(error) ? NO_SQL : "Gagal menyimpan template." };
  revalidatePath(`/tim/${ws}`);
  const n = data.sections.reduce((a, s) => a + s.tasks.length, 0);
  return { message: `Template "${name}" ${replaced ? "diperbarui" : "disimpan"} ✓ (${data.sections.filter((s) => s.name).length} bagian, ${n} tugas)` };
}

/** Tambahkan isi template ke aktivitas: bagian yang namanya sama dipakai ulang, tugas baru dibuat lengkap dengan checklist. */
export async function applyActivityTemplate(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const tpl = str(f, "template");
  const assignee = str(f, "assignee");
  const start = str(f, "start") || todayJakarta();
  if (!isId(tpl)) return { error: "Pilih templatenya dulu." };
  if (!isId(assignee)) return { error: "Pilih siapa yang mengerjakan." };
  if (!isDate(start)) return { error: "Tanggal mulai tidak valid." };
  const { supabase, uid } = await me();
  const { data: t, error: te } = await supabase.from("ws_templates").select("name, data, uses").eq("id", tpl).maybeSingle();
  if (te || !t) return { error: missing(te) ? NO_SQL : "Template tidak ditemukan." };
  const data = t.data as TplData;
  const { data: existing } = await supabase.from("ws_sections").select("id, name").eq("workspace_id", ws).eq("archived", false);
  const secs = [...((existing ?? []) as { id: string; name: string }[])];
  let made = 0;
  let updated = 0;
  const { data: rules } = await supabase.from("ws_repeats").select("id, title, assignee_id").eq("workspace_id", ws);
  for (const s of data.sections ?? []) {
    let sid: string | null = null;
    if (s.name) {
      const found = secs.find((x) => x.name.trim().toLowerCase() === s.name.trim().toLowerCase());
      if (found) sid = found.id;
      else {
        const { data: ns, error } = await supabase.from("ws_sections").insert({ workspace_id: ws, name: s.name.slice(0, 40), sort: secs.length }).select("id, name").single();
        if (error || !ns) return { error: error?.code === "42501" ? "Hanya pemilik/Pengelola yang bisa memakai template aktivitas." : "Gagal membuat bagian dari template." };
        secs.push(ns as { id: string; name: string });
        sid = ns.id;
      }
    }
    for (const k of (s.tasks ?? []).slice(0, 200)) {
      const rule = repeatOf(k.rep, start);
      if (rule) {
        const title = String(k.t).slice(0, 160);
        const items = (k.items ?? []).map((x) => String(x).trim().slice(0, 160)).filter(Boolean).slice(0, 50);
        // Sudah ada tugas rutin bernama sama untuk orang yang sama? Perbarui, jangan dobel.
        const same = (rules ?? []).find((r) => r.title.trim().toLowerCase() === title.trim().toLowerCase() && r.assignee_id === assignee);
        if (same) {
          const { error } = await supabase
            .from("ws_repeats")
            .update({ description: k.d ? String(k.d).slice(0, 2000) : null, section_id: sid, important: !!k.imp, ...rule, items, active: true })
            .eq("id", same.id);
          if (!error) {
            const tid = await todayInstance(supabase, same.id, todayJakarta());
            if (tid) await syncRepeatInstance(supabase, ws, tid, items);
            updated++;
            continue;
          }
        }
        const { error } = await supabase.from("ws_repeats").insert({
          workspace_id: ws,
          title: String(k.t).slice(0, 160),
          description: k.d ? String(k.d).slice(0, 2000) : null,
          assignee_id: assignee,
          section_id: sid,
          important: !!k.imp,
          ...rule,
          items,
          start_date: start,
          created_by: uid,
        });
        if (!error) {
          made++;
          continue;
        }
        if (!missing(error)) return { error: made ? `${made} tugas sudah ditambahkan, sisanya gagal.` : "Gagal membuat tugas rutin dari template." };
      }
      const { data: nt, error } = await supabase
        .from("ws_tasks")
        .insert({
          workspace_id: ws,
          title: String(k.t).slice(0, 160),
          description: k.d ? String(k.d).slice(0, 2000) : null,
          assignee_id: assignee,
          created_by: uid,
          plan_date: start,
          due_date: addDays(start, Math.min(365, Math.max(0, Number(k.days ?? 7)))),
          section_id: sid,
          important: !!k.imp,
        })
        .select("id")
        .single();
      if (error || !nt) return { error: made ? `${made} tugas sudah ditambahkan, sisanya gagal.` : error?.code === "42501" ? "Hanya pemilik/Pengelola yang bisa memakai template, dan paket Plus pemilik harus aktif." : "Gagal membuat tugas dari template." };
      made++;
      const titles = (k.items ?? []).map((x) => String(x).trim().slice(0, 160)).filter(Boolean).slice(0, 100);
      if (titles.length) await supabase.from("ws_task_items").insert(titles.map((title, i) => ({ task_id: nt.id, workspace_id: ws, title, sort: i })));
    }
  }
  await supabase.from("ws_templates").update({ uses: (t.uses ?? 0) + 1 }).eq("id", tpl);
  await supabase.rpc("ws_repeat_run", { p_ws: ws });
  if (made && assignee !== uid) {
    const { data: w } = await supabase.from("workspaces").select("name").eq("id", ws).maybeSingle();
    await notifyTeam(ws, [assignee], uid, `📋 ${made} tugas baru · ${w?.name ?? "Aktivitas"}`, `Dari template "${t.name}". Mulai ${start}.`, `/tim/${ws}?tab=tugas`);
  }
  refreshTask(ws);
  revalidatePath("/tim");
  return { message: `Template "${t.name}" dipakai ✓ (${made} tugas baru${updated ? `, ${updated} tugas rutin diperbarui` : ""})` };
}

export async function deleteTemplate(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const { supabase } = await me();
  await supabase.from("ws_templates").delete().eq("id", str(f, "id"));
  if (ws) revalidatePath(`/tim/${ws}`, "layout");
}
