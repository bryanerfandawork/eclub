"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { followupUrl, readFollowupRows, type Followup } from "@/lib/followup";
import { saveFollowups, tellFollowup } from "@/lib/followup-server";
import { notifyTeam } from "@/lib/team-notify";
import type { FormState } from "./auth";

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, uid: data?.claims?.sub ?? "" };
}

function refresh(ws: string, task?: string | null) {
  if (task) revalidatePath(`/tim/${ws}/tugas/${task}`);
  revalidatePath(`/tim/${ws}`);
  revalidatePath("/today");
}

/** Tambah tindak lanjut dari kartu tugas (setelah laporan terkirim). */
export async function addFollowups(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const ws = str(f, "ws");
  const task = str(f, "task");
  if (!isId(ws) || !isId(task)) return { error: "Tugas tidak ditemukan." };
  const rows = readFollowupRows(String(f.get("followups") ?? ""));
  if (!rows.length) return { error: "Tulis dulu tindak lanjutnya." };
  if (rows.some((r) => (r.user && !isId(r.user)) || (r.due && !isDate(r.due)))) return { error: "Periksa lagi orang dan deadline-nya." };
  const { supabase, uid } = await me();
  const { error } = await saveFollowups(supabase, uid, ws, task, rows);
  if (error) return { error };
  refresh(ws, task);
  return { message: `${rows.length} tindak lanjut tersimpan ✓` };
}

/** Centang / batal centang. Penulisnya dikabari saat beres. */
export async function toggleFollowup(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  if (!isId(id)) return;
  const done = f.get("done") !== "1";
  const { supabase, uid } = await me();
  const { data } = await supabase.from("ws_followups").update({ done }).eq("id", id).eq("done", !done).select("*, workspaces(name)").maybeSingle();
  if (!data) return;
  const row = data as unknown as Followup & { workspaces: { name: string } | null };
  if (done && row.created_by && row.created_by !== uid) {
    const { data: p } = await supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle();
    await notifyTeam(row.workspace_id, [row.created_by], uid, `✅ Tindak lanjut beres · ${row.workspaces?.name ?? "Aktivitas"}`, `${p?.full_name ?? "Anggota"}: ${row.title.slice(0, 200)}`, followupUrl(row), `tindak-beres-${id}`);
  }
  refresh(row.workspace_id, row.task_id);
}

/** Ubah isi, orang, atau deadline (penulis, pemilik, Pengelola). */
export async function editFollowup(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  const title = str(f, "title", 300);
  const user = str(f, "user");
  const due = str(f, "due");
  if (!isId(id) || !title || !isId(user) || (due && !isDate(due))) return;
  const { supabase, uid } = await me();
  const { data: old } = await supabase.from("ws_followups").select("*").eq("id", id).maybeSingle();
  if (!old) return;
  const { error } = await supabase.from("ws_followups").update({ title, assignee_id: user, due_date: due || null }).eq("id", id);
  if (error) return;
  const o = old as Followup;
  if (o.assignee_id !== user) await tellFollowup(supabase, uid, o.workspace_id, o.task_id, user, [{ title, due_date: due || null }]);
  refresh(o.workspace_id, o.task_id);
}

export async function deleteFollowup(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id");
  if (!isId(id)) return;
  const { supabase } = await me();
  const { data } = await supabase.from("ws_followups").delete().eq("id", id).select("workspace_id, task_id").maybeSingle();
  if (data) refresh(data.workspace_id as string, data.task_id as string | null);
}
