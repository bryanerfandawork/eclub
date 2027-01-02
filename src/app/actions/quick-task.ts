"use server";

import { addDaily } from "./growth";
import type { FormState } from "./auth";
import { headText } from "@/lib/checklist";
import { tanggalPendek, todayJakarta } from "@/lib/format";
import { linesOf, type QuickTarget } from "@/lib/quick-task";
import { getQuickTarget } from "@/lib/quick-task-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { notifyTeam } from "@/lib/team-notify";

const DEMO = "Mode demo: data belum bisa disimpan sampai database disambungkan.";
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
type Db = Awaited<ReturnType<typeof createClient>>;

function fail(e: { code?: string; message?: string } | null, text: string) {
  if (e?.code === "42501") return "Belum bisa masuk ke Aktivitas itu. Yang boleh menambah tugas hanya pemilik dan Pengelola, dan paket Plus pemiliknya harus aktif.";
  return e?.code === "P0001" && e.message ? e.message : text;
}

/** Kartu, tugas, dan anggota dari aktivitas yang dipilih. Dibaca saat dipilih, supaya Hari ini tetap cepat terbuka. */
export async function quickTarget(ws: string): Promise<QuickTarget | null> {
  return isId(String(ws)) ? getQuickTarget(ws) : null;
}

/** Hapus rencana pribadi yang sudah jadi tugas Aktivitas, supaya satu pekerjaan hanya ada satu kali. */
async function dropPlans(db: Db, ids: string[]) {
  const { error } = await db.from("daily_actions").delete().in("id", ids);
  if (error) await db.from("daily_actions").update({ status: "closed", closed_at: new Date().toISOString() }).in("id", ids);
}

/**
 * Catat tugas (Ridha, 2 Jan 2027). Satu isian untuk tiga tujuan:
 * 1. tanpa aktivitas atau Aktivitas sendiri: rencana pribadi dengan tanggalnya (batas paket Gratis di addDaily),
 * 2. aktivitas tim + kartu: tugas baru, beserta poinnya,
 * 3. aktivitas tim + tugas yang sudah ada: poin baru di checklist tugas itu.
 * `id` = rencana pribadi yang diubah. Kalau tujuannya aktivitas tim, rencananya pindah (bukan disalin).
 * Hak akses tetap diperiksa database (wst_insert, wsi_write).
 */
export async function saveQuickTask(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const title = str(f, "title", 160);
  const date = str(f, "date") || todayJakarta();
  const id = isId(str(f, "id")) ? str(f, "id") : null;
  const wsId = isId(str(f, "workspace_id")) ? str(f, "workspace_id") : null;
  if (!title) return { error: "Tulis tugasnya dulu." };
  if (!isDate(date)) return { error: "Tanggal tidak valid." };
  const today = todayJakarta();
  const db = await createClient();
  const { data: auth } = await db.auth.getClaims();
  const uid = auth?.claims?.sub ?? "";
  const { data: plan } = id ? await db.from("daily_actions").select("*").eq("id", id).maybeSingle() : { data: null };
  if (id && !plan) return { error: "Rencana ini sudah tidak ada. Muat ulang halamannya." };
  if (date < today && date !== plan?.action_date) return { error: "Deadline tidak boleh sebelum hari ini." };

  const target = wsId ? await getQuickTarget(wsId) : null;
  const into = isId(str(f, "task_id")) ? str(f, "task_id") : null;
  const due = date === today ? "hari ini" : tanggalPendek(date);

  // Langkah mimpi tetap rencana pribadi: centangnya tersambung ke Mimpi.
  if (target && wsId && !plan?.dream_action_id) {
    if (into) {
      const t = target.tasks.find((x) => x.id === into);
      if (!t) return { error: "Tugas itu sudah selesai atau sudah tidak ada. Pilih yang lain." };
      const { data: last } = await db.from("ws_task_items").select("sort").eq("task_id", into).order("sort", { ascending: false }).limit(1).maybeSingle();
      const { error } = await db.from("ws_task_items").insert({ task_id: into, workspace_id: wsId, title: headText(title) || title, sort: Number(last?.sort ?? -1) + 1, assignee_id: uid, plan_date: date });
      if (error) return { error: fail(error, "Poinnya belum tersimpan. Coba lagi sebentar.") };
      if (id) await dropPlans(db, [id]);
      return { message: `Jadi poin di "${t.title}" ✓ Deadline ${due}.`, refresh: true };
    }
    if (target.manage) {
      const section = target.sections.find((s) => s.id === str(f, "section_id"));
      if (target.sections.length && !section) return { error: `Pilih ${target.level} dulu.` };
      const who = target.people.find((p) => p.id === str(f, "assignee"))?.id ?? uid;
      const { data: made, error } = await db
        .from("ws_tasks")
        .insert({ workspace_id: wsId, title, assignee_id: who, created_by: uid, plan_date: date, due_date: date, section_id: section?.id ?? null })
        .select("id, workspaces(name)")
        .single();
      if (error || !made) return { error: fail(error, "Tugasnya belum tersimpan. Coba lagi sebentar.") };
      const points = linesOf(str(f, "points", 5000));
      const bad = points.length ? (await db.from("ws_task_items").insert(points.map((t, sort) => ({ task_id: made.id, workspace_id: wsId, title: t, sort })))).error : null;
      if (id) await dropPlans(db, [id]);
      const name = (made.workspaces as unknown as { name: string } | null)?.name ?? "Aktivitas";
      if (who !== uid) await notifyTeam(wsId, [who], uid, `Tugas baru · ${name}`, title, `/tim/${wsId}/tugas/${made.id}`);
      if (bad) return { message: `Tugasnya masuk ke ${name}, tetapi poinnya belum. Buka tugasnya untuk menambah poin.`, refresh: true };
      return { message: `Masuk ke ${name}${section ? ` › ${section.name}` : ""} ✓ Deadline ${due}.`, refresh: true };
    }
  }

  // Rencana pribadi (boleh diberi label aktivitas).
  if (!id) {
    const r = await addDaily(undefined, f);
    return r?.error ? r : { message: `Tersimpan ✓ Deadline ${due}.`, refresh: true };
  }
  const { error } = await db.from("daily_actions").update({ title, action_date: date, workspace_id: wsId, ...(f.has("dream_id") ? { dream_id: isId(str(f, "dream_id")) ? str(f, "dream_id") : null } : {}) }).eq("id", id);
  if (error) return { error: "Perubahannya belum tersimpan. Coba lagi sebentar." };
  return { message: `Tersimpan ✓ Deadline ${due}.`, refresh: true };
}

/** Rencana lama yang hanya berlabel aktivitas tim, sekali tekan jadi tugas sungguhan di kartu yang dipilih. */
export async function movePlans(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const wsId = str(f, "workspace_id");
  const target = isId(wsId) ? await getQuickTarget(wsId) : null;
  if (!target?.manage) return { error: "Hanya pemilik dan Pengelola yang bisa menambah tugas di Aktivitas ini." };
  const section = target.sections.find((s) => s.id === str(f, "section_id"));
  if (target.sections.length && !section) return { error: `Pilih ${target.level} dulu.` };
  const db = await createClient();
  const { data: auth } = await db.auth.getClaims();
  const uid = auth?.claims?.sub ?? "";
  // Dibaca ulang dari database: yang sudah selesai atau sudah dipindah tidak ikut.
  const { data } = await db.from("daily_actions").select("*").in("id", f.getAll("ids").map(String).filter(isId).slice(0, 50)).eq("workspace_id", wsId).eq("done", false);
  const plans = ((data ?? []) as { id: string; title: string; action_date: string; status?: string; dream_action_id?: string | null }[]).filter((p) => p.status !== "closed" && !p.dream_action_id);
  if (!plans.length) return { message: "Semuanya sudah masuk ✓", refresh: true };
  const { error } = await db.from("ws_tasks").insert(plans.map((p) => ({ workspace_id: wsId, title: p.title, assignee_id: uid, created_by: uid, plan_date: p.action_date, due_date: p.action_date, section_id: section?.id ?? null })));
  if (error) return { error: fail(error, "Belum berhasil dipindah. Coba lagi sebentar.") };
  await dropPlans(db, plans.map((p) => p.id));
  return { message: `${plans.length} tugas masuk ke Aktivitas ✓`, refresh: true };
}
