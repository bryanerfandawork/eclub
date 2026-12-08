"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToSubs } from "@/lib/push";
import type { FormState } from "./auth";

/** Aktivitas Induk (SQL 059): tautan induk-anak, persetujuan, dan target yang dipecah ke tim. */

const DEMO = "Mode demo: data belum bisa disimpan.";
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);

function dbError(e: { message?: string; code?: string } | null, fallback: string) {
  if (!e) return fallback;
  if (e.code === "42883" || e.code === "42P01" || e.code === "PGRST202" || /does not exist|schema cache/i.test(e.message ?? "")) return "Fitur Aktivitas Induk belum aktif. Jalankan SQL 059 dulu.";
  if (e.code === "P0001" && e.message) return e.message;
  return fallback;
}

function refresh(...ids: (string | null | undefined)[]) {
  revalidatePath("/tim");
  for (const id of ids) if (id) revalidatePath(`/tim/${id}`, "layout");
}

/** Notifikasi HP ke pemilik aktivitas (lonceng sudah diisi oleh fungsi database). */
function pushOwner(ws: string, title: string, body: string, url: string) {
  after(async () => {
    const admin = createAdminClient();
    if (!admin) return;
    const { data: w } = await admin.from("workspaces").select("owner_id").eq("id", ws).maybeSingle();
    if (!w?.owner_id) return;
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", w.owner_id);
    if (subs?.length) await sendPushToSubs(admin, subs, { title, body, url, tag: `induk-${ws}` }).catch(() => 0);
  });
}

/** Pemilik aktivitas anak: "Laporkan ke aktivitas induk". */
export async function requestParent(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const parent = str(f, "parent");
  const code = str(f, "code", 300);
  if (!isId(ws)) return { error: "Aktivitas tidak dikenal." };
  if (!isId(parent) && !code) return { error: "Pilih aktivitas induk, atau tempel kode/tautan undangannya." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_link_request", { p_child: ws, p_parent: isId(parent) ? parent : null, p_code: isId(parent) ? null : code });
  if (error) return { error: dbError(error, "Gagal mengirim permintaan.") };
  const pid = String(data ?? "");
  const { data: link } = await supabase.from("ws_links").select("status").eq("child_id", ws).maybeSingle();
  refresh(ws, pid);
  if (link?.status === "active") return { message: "Terhubung ✓ Progres aktivitas ini sudah terlihat di aktivitas induk." };
  pushOwner(pid, "Permintaan tim baru 🤝", "Ada aktivitas yang ingin melapor ke Anda. Setujui di tab Tim di bawah.", `/tim/${pid}?tab=bawah`);
  return { message: "Permintaan terkirim ✓ Menunggu persetujuan pemilik aktivitas induk." };
}

/** Pemilik induk: setujui / tolak permintaan. */
export async function decideLink(f: FormData) {
  if (isDemoMode) return;
  const child = str(f, "child");
  const parent = str(f, "ws");
  const ok = str(f, "ok") === "1";
  const supabase = await createClient();
  const { error } = await supabase.rpc("ws_link_decide", { p_child: child, p_ok: ok });
  if (!error && ok) pushOwner(child, "Disetujui pimpinan ✓", "Progres aktivitas Anda sekarang terlihat oleh pimpinan.", `/tim/${child}`);
  refresh(child, parent);
}

/** Batalkan permintaan / lepas tautan (pemilik anak atau pemilik induk). */
export async function removeLink(f: FormData) {
  if (isDemoMode) return;
  const child = str(f, "child");
  const supabase = await createClient();
  await supabase.rpc("ws_link_remove", { p_child: child });
  refresh(child, str(f, "ws"));
}

/** Pimpinan: bagi target induk ke satu tim. */
export async function splitGoal(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const ws = str(f, "ws");
  const goal = str(f, "goal");
  const child = str(f, "child");
  if (!isId(goal) || !isId(child)) return { error: "Pilih target dan timnya." };
  const target = Number(String(f.get("target") ?? "").replace(/[^\d.]/g, "")) || 0;
  const supabase = await createClient();
  const { error } = await supabase.rpc("ws_goal_split", { p_goal: goal, p_child: child, p_target: target, p_title: str(f, "title", 120) || null });
  if (error) return { error: dbError(error, "Gagal membagi target.") };
  pushOwner(child, "Target baru dari pimpinan 🎯", "Cek tab Progres untuk melihat target tim Anda.", `/tim/${child}?tab=progres`);
  refresh(ws, child);
  return { message: "Target dibagikan ✓ Capaian tim ini otomatis dijumlah ke target induk." };
}

/** Pemilik/Pengelola anak: kaitkan target tim ke target induk (kosong = lepas). */
export async function attachGoal(f: FormData) {
  if (isDemoMode) return;
  const ws = str(f, "ws");
  const parentGoal = str(f, "parent_goal");
  const supabase = await createClient();
  await supabase.rpc("ws_goal_attach", { p_goal: str(f, "id"), p_parent_goal: isId(parentGoal) ? parentGoal : null });
  const { data: l } = await supabase.from("ws_links").select("parent_id").eq("child_id", ws).maybeSingle();
  refresh(ws, l?.parent_id as string | undefined);
}
