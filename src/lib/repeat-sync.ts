import "server-only";
import type { createClient } from "./supabase/server";
import { headText, isHead } from "./checklist";

type Db = Awaited<ReturnType<typeof createClient>>;
type Old = { title: string; done: boolean; is_heading?: boolean | null; assignee_id?: string | null; plan_date?: string | null };

const key = (t: string) => headText(t).toLowerCase();

/**
 * Samakan checklist tugas hari ini dari tugas rutin dengan daftar terbaru.
 * Poin yang namanya sama tetap dicentang & tetap ber-CC/deadline seperti sebelumnya.
 */
export async function syncRepeatInstance(supabase: Db, ws: string, taskId: string, items: string[]) {
  const { data } = await supabase.from("ws_task_items").select("*").eq("task_id", taskId);
  const old = (data ?? []) as Old[];
  const keep = new Map(old.filter((o) => !isHead(o)).map((o) => [key(o.title), o]));
  await supabase.from("ws_task_items").delete().eq("task_id", taskId);
  if (!items.length) return;
  await supabase.from("ws_task_items").insert(
    items.map((title, i) => {
      const o = isHead({ title }) ? undefined : keep.get(key(title));
      return { task_id: taskId, workspace_id: ws, title, sort: i, done: !!o?.done, assignee_id: o?.assignee_id ?? null, plan_date: o?.plan_date ?? null };
    }),
  );
}

/** Tugas hari ini (belum selesai) dari aturan rutin ini, bila ada. */
export async function todayInstance(supabase: Db, ruleId: string, today: string) {
  const { data } = await supabase.from("ws_tasks").select("id").eq("repeat_id", ruleId).eq("repeat_date", today).eq("status", "open").maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

/**
 * Checklist tugas hari ini diubah (tambah/hapus/ubah urutan) → aturan tugas rutinnya ikut berubah,
 * supaya jadwal berikutnya memakai checklist terbaru. Hanya pemilik/Pengelola (RLS ws_repeats).
 */
export async function syncRuleFromTask(supabase: Db, taskId: string) {
  const { data: t } = await supabase.from("ws_tasks").select("repeat_id").eq("id", taskId).maybeSingle();
  const rid = (t as { repeat_id?: string | null } | null)?.repeat_id;
  if (!rid) return;
  const { data } = await supabase.from("ws_task_items").select("*").eq("task_id", taskId).order("sort").order("created_at");
  const lines = ((data ?? []) as Old[]).map((i) => (isHead(i) ? `# ${headText(i.title)}` : i.title)).slice(0, 50);
  await supabase.from("ws_repeats").update({ items: lines }).eq("id", rid);
}

/** Simpan template: nama sama di aktivitas yang sama (milik saya) = timpa, bukan dobel. Mengembalikan error atau null. */
export async function upsertTemplate(supabase: Db, row: { owner_id: string; workspace_id: string; kind: "checklist" | "activity"; name: string; data: unknown }) {
  const { data: same } = await supabase.from("ws_templates").select("id").eq("owner_id", row.owner_id).eq("workspace_id", row.workspace_id).eq("kind", row.kind).ilike("name", row.name.replace(/[%_\\]/g, (c) => `\\${c}`)).limit(1);
  const id = (same as { id: string }[] | null)?.[0]?.id;
  const { error } = id ? await supabase.from("ws_templates").update({ name: row.name, data: row.data }).eq("id", id) : await supabase.from("ws_templates").insert(row);
  return { error, replaced: !!id };
}
