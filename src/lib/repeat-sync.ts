import "server-only";
import type { createClient } from "./supabase/server";
import { headText, isHead, toLine, type LineCtx } from "./checklist";
import { plainTitle } from "./proof";

type Db = Awaited<ReturnType<typeof createClient>>;
type Old = { title: string; done: boolean; is_heading?: boolean | null; assignee_id?: string | null; plan_date?: string | null; proof_kind?: string | null; proof_value?: string | null; proof_at?: string | null; proof_by?: string | null; extra?: boolean | null } & Record<string, unknown>;

/** Status per poin + tanda sisa (SQL 125) yang harus bertahan saat checklist ditulis ulang. */
const KEEP = ["outcome", "outcome_note", "outcome_date", "outcome_by", "outcome_at", "outcome_task", "carried_from", "carry_count"] as const;

const key = (t: string) => plainTitle(headText(t)).toLowerCase();

/**
 * Samakan checklist tugas hari ini dari tugas rutin dengan daftar terbaru.
 * Poin yang namanya sama tetap dicentang & tetap ber-CC/deadline seperti sebelumnya.
 */
export async function syncRepeatInstance(supabase: Db, ws: string, taskId: string, items: string[]) {
  const { data } = await supabase.from("ws_task_items").select("*").eq("task_id", taskId);
  const old = (data ?? []) as Old[];
  const keep = new Map(old.filter((o) => !isHead(o) && !o.extra).map((o) => [key(o.title), o]));
  // Titipan dari jadwal sebelumnya (SQL 125) bukan bagian dari aturan, jadi dibiarkan. Setelah penulisan ulang diletakkan paling bawah.
  const extras = old.filter((o) => o.extra).map((o) => String(o.id));
  const mine = old.filter((o) => !o.extra).map((o) => String(o.id));
  if (mine.length) await supabase.from("ws_task_items").delete().in("id", mine);
  if (extras.length) await Promise.all(extras.map((id, i) => supabase.from("ws_task_items").update({ sort: items.length + i }).eq("id", id)));
  if (!items.length) return;
  await supabase.from("ws_task_items").insert(
    items.map((title, i) => {
      const o = isHead({ title }) ? undefined : keep.get(key(title));
      // Bukti yang sudah diisi ikut dipertahankan (SQL 068).
      const proof = o?.proof_value ? { proof_value: o.proof_value, proof_at: o.proof_at ?? null, proof_by: o.proof_by ?? null } : {};
      const marks = o && (o.outcome || o.carried_from) ? Object.fromEntries(KEEP.map((k) => [k, o[k] ?? (k === "carry_count" ? 0 : null)])) : {};
      return { task_id: taskId, workspace_id: ws, title, sort: i, done: !!o?.done, assignee_id: o?.assignee_id ?? null, plan_date: o?.plan_date ?? null, ...proof, ...marks };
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
  const { data: t } = await supabase.from("ws_tasks").select("repeat_id, workspace_id, plan_date").eq("id", taskId).maybeSingle();
  const tk = t as { repeat_id?: string | null; workspace_id: string; plan_date: string } | null;
  const rid = tk?.repeat_id;
  if (!rid) return;
  const { data } = await supabase.from("ws_task_items").select("*").eq("task_id", taskId).order("sort").order("created_at");
  // Semua pengaturan poin ikut: bukti, CC, deadline (relatif tanggal tugas).
  const ctx = await lineCtx(supabase, tk.workspace_id, tk.plan_date);
  const lines = ((data ?? []) as Old[]).filter((i) => !i.extra).map((i) => toLine(i, ctx)).slice(0, 50);
  await supabase.from("ws_repeats").update({ items: lines }).eq("id", rid);
}

/**
 * Cara menulis CC & deadline poin sebagai teks (template / Tugas Rutin): CC = "@username" (atau id bila belum punya username),
 * deadline = selisih hari dari tanggal tugas `base`.
 */
export async function lineCtx(supabase: Db, ws: string, base?: string | null): Promise<LineCtx> {
  const { data } = await supabase.rpc("ws_people", { p_ws: ws });
  const users = new Map(((data ?? []) as { user_id: string; username: string | null }[]).map((p) => [p.user_id, p.username]));
  return { base: base ?? null, cc: (uid) => (users.get(uid) ? `@${users.get(uid)}` : uid) };
}

/** Simpan template: nama sama di aktivitas yang sama (milik saya) = timpa, bukan dobel. Mengembalikan error atau null. */
export async function upsertTemplate(supabase: Db, row: { owner_id: string; workspace_id: string; kind: "checklist" | "activity"; name: string; data: unknown }) {
  const { data: same } = await supabase.from("ws_templates").select("id").eq("owner_id", row.owner_id).eq("workspace_id", row.workspace_id).eq("kind", row.kind).ilike("name", row.name.replace(/[%_\\]/g, (c) => `\\${c}`)).limit(1);
  const id = (same as { id: string }[] | null)?.[0]?.id;
  const { error } = id ? await supabase.from("ws_templates").update({ name: row.name, data: row.data }).eq("id", id) : await supabase.from("ws_templates").insert(row);
  return { error, replaced: !!id };
}
