"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { pushUsers } from "@/lib/team-notify";
import type { FormState } from "./auth";
import { cleanLink } from "@/lib/safe-path";
import { cheer } from "@/lib/praise";

/* ACC atasan (SQL 066): pengaturan per aktivitas + keputusan atasan. */

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const MODES = ["off", "all", "some"] as const;

function refresh(ws?: string, task?: string) {
  revalidatePath("/today");
  revalidatePath("/tim");
  if (ws) revalidatePath(`/tim/${ws}`, "layout");
  if (ws && task) revalidatePath(`/tim/${ws}/tugas/${task}`);
}

/** Pemilik mengatur: mode ACC, siapa atasannya, atasan per tahapan, pimpinan induk ikut ACC. */
export async function saveApproval(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const ws = str(f, "ws");
  if (!isId(ws)) return { error: "Aktivitas tidak ditemukan." };
  const mode = (MODES as readonly string[]).includes(str(f, "approval")) ? (str(f, "approval") as (typeof MODES)[number]) : "off";
  const approvers = f.getAll("approver").map(String).filter(isId).slice(0, 30);
  const supabase = await createClient();
  const { error } = await supabase
    .from("workspaces")
    .update({ approval: mode, approvers, approval_parent: mode !== "off" && f.get("approval_parent") === "on" })
    .eq("id", ws);
  if (error) {
    if (/Plus/i.test(error.message ?? "")) return { error: "ACC atasan butuh EClub Plus. Upgrade dulu ya." };
    if (/approval|schema cache|does not exist/i.test(error.message ?? "")) return { error: "Fitur ACC atasan aktif setelah SQL 066 dijalankan." };
    return { error: "Gagal menyimpan." };
  }
  // Atasan khusus per tahapan: field "sec_<id>" (kosong = ikut atasan umum).
  const secs = [...f.keys()].filter((k) => k.startsWith("sec_"));
  await Promise.all(
    secs.map((k) => {
      const id = k.slice(4);
      const v = str(f, k);
      return isId(id) ? supabase.from("ws_sections").update({ approver_id: isId(v) ? v : null }).eq("id", id).eq("workspace_id", ws) : null;
    }),
  );
  refresh(ws);
  return { message: mode === "off" ? "Tersimpan ✓ ACC atasan dimatikan." : "Tersimpan ✓ ACC atasan aktif." };
}

/** Atasan: setujui atau kembalikan (wajib catatan). */
export async function accDecide(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const task = str(f, "task");
  const ok = str(f, "ok") === "1";
  const note = str(f, "note", 500);
  if (!isId(task)) return { error: "Tugas tidak ditemukan." };
  if (!ok && !note) return { error: "Tulis dulu apa yang perlu diperbaiki." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_acc_decide", { p_task: task, p_ok: ok, p_note: note || null });
  if (error) return { error: error.code === "P0001" && error.message ? error.message : "Gagal menyimpan. Coba lagi." };
  const r = data as { ws: string; to: string[]; title: string; ws_name: string; by: string } | null;
  if (r?.to?.length) {
    pushUsers(
      r.to,
      ok ? `✅ Di-ACC · ${r.ws_name}` : `↩️ Dikembalikan · ${r.ws_name}`,
      // Empati & sanjungan untuk anggota (Ridha, 14 Des 2026), kalimatnya acak.
      ok ? `${r.by} menyetujui: ${r.title}. ${cheer("acc_ok")}`.slice(0, 220) : `${r.by} minta diperbaiki: ${r.title}. ${note} ${cheer("acc_balik")}`.slice(0, 260),
      `/tim/${r.ws}/tugas/${task}`,
      `acc-${task}`,
    );
  }
  refresh(r?.ws, task);
  return { message: ok ? `✅ Disetujui. Tugas resmi selesai. ${cheer("acc")}` : "↩️ Dikembalikan. Anggota sudah diberi tahu. Terima kasih sudah membimbing dengan jelas." };
}

/** Atasan mengubah catatan pengerjaan / link bukti sebelum ACC (SQL 075). */
export async function accEdit(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const task = str(f, "task");
  if (!isId(task)) return { error: "Tugas tidak ditemukan." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("ws_acc_edit", { p_task: task, p_note: str(f, "proof_note", 2000), p_link: cleanLink(str(f, "proof_link", 500)) });
  if (error) {
    if (error.code === "PGRST202" || /does not exist|schema cache/i.test(error.message ?? "")) return { error: "Fitur ini aktif setelah SQL 075 dijalankan." };
    return { error: error.code === "P0001" && error.message ? error.message : "Gagal menyimpan. Coba lagi." };
  }
  const { data: t } = await supabase.from("ws_tasks").select("workspace_id").eq("id", task).maybeSingle();
  refresh(t?.workspace_id, task);
  return { message: "Perubahan tersimpan ✓ Sekarang tinggal setujui." };
}

/** Atasan meng-ACC beberapa tugas sekaligus (centang di daftar "Perlu ACC"). */
export async function accDecideMany(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const tasks = [...new Set(f.getAll("task").map(String).filter(isId))].slice(0, 50);
  if (!tasks.length) return { error: "Centang dulu tugas yang mau di-ACC." };
  const supabase = await createClient();
  let ok = 0;
  const wss = new Set<string>();
  for (const task of tasks) {
    const { data, error } = await supabase.rpc("ws_acc_decide", { p_task: task, p_ok: true, p_note: null });
    if (error) continue;
    ok++;
    const r = data as { ws: string; to: string[]; title: string; ws_name: string; by: string } | null;
    if (r?.ws) wss.add(r.ws);
    if (r?.to?.length) pushUsers(r.to, `✅ Di-ACC · ${r.ws_name}`, `${r.by} menyetujui: ${r.title}. ${cheer("acc_ok")}`.slice(0, 220), `/tim/${r.ws}/tugas/${task}`, `acc-${task}`);
  }
  refresh();
  for (const ws of wss) refresh(ws);
  if (!ok) return { error: "Belum ada yang berhasil di-ACC. Coba lagi." };
  return { message: `✅ ${ok} tugas di-ACC dan resmi selesai.${ok < tasks.length ? ` ${tasks.length - ok} gagal, coba lagi satu per satu.` : ` ${cheer("acc")}`}` };
}

/* ---------------- Tugas rutin yang terlewat / kurang poin (SQL 077) ---------------- */

const lateMissing = (e: { code?: string; message?: string } | null) => !!e && (e.code === "PGRST202" || /does not exist|schema cache/i.test(e.message ?? ""));

/** Atasan: Terima saja (anggap selesai) atau Minta lengkapi (dibuka lagi + diberi waktu). Catatan opsional. */
export async function lateDecide(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const task = str(f, "task");
  const ok = str(f, "ok") === "1";
  const note = str(f, "note", 500);
  if (!isId(task)) return { error: "Tugas tidak ditemukan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_late_decide", { p_task: task, p_ok: ok, p_note: note || null });
  if (error) {
    if (lateMissing(error)) return { error: "Fitur ini aktif setelah SQL 077 dijalankan." };
    return { error: error.code === "P0001" && error.message ? error.message : "Gagal menyimpan. Coba lagi." };
  }
  const r = data as { ws: string; to: string[]; title: string; ws_name: string; by: string } | null;
  if (r?.to?.length) {
    pushUsers(
      r.to,
      ok ? `✅ Diterima · ${r.ws_name}` : `↩️ Minta dilengkapi · ${r.ws_name}`,
      (ok ? `${r.by} menerima: ${r.title}. ${cheer("acc_ok")}` : `${r.by} minta dilengkapi: ${r.title}${note ? `. ${note}` : ""}. ${cheer("acc_balik")}`).slice(0, 260),
      `/tim/${r.ws}/tugas/${task}`,
      `late-${task}`,
    );
  }
  refresh(r?.ws, task);
  return { message: ok ? "✅ Diterima. Tercatat selesai (diterima atasan)." : "↩️ Terkirim. Tugasnya dibuka lagi dan orangnya sudah diberi tahu." };
}

/** Pemilik / Pengelola: berapa hari tugas rutin yang belum beres masih boleh diselesaikan (-1 = tanpa batas). */
export async function saveLateDays(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const ws = str(f, "ws");
  const days = Number(str(f, "late_days"));
  if (!isId(ws) || !Number.isInteger(days) || days < -1 || days > 30) return { error: "Pilihan tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("ws_set_late_days", { p_ws: ws, p_days: days });
  if (error) {
    if (lateMissing(error)) return { error: "Fitur ini aktif setelah SQL 077 dijalankan." };
    return { error: error.code === "P0001" && error.message ? error.message : "Gagal menyimpan." };
  }
  refresh(ws);
  return { message: "Tenggat tersimpan ✓" };
}
