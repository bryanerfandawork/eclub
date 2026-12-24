"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { pushUsers, splitMembers, taskUrl } from "@/lib/team-notify";
import { UNFINISHED, isUnfinishedKind } from "@/lib/unfinished";
import { readPoints, submitPoints } from "@/lib/points-server";
import type { FormState } from "./auth";

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const fail = (e: { code?: string; message?: string }): FormState => ({
  error: e.code === "P0001" && e.message ? e.message : e.code === "PGRST202" ? "Laporan ini aktif setelah SQL 124 dijalankan." : "Gagal menyimpan. Coba lagi.",
});

function refresh(ws: string, task: string) {
  revalidatePath(taskUrl(ws, task));
  revalidatePath(`/tim/${ws}`);
  revalidatePath("/today");
}

/** Yang mengerjakan melapor: belum selesai, lalu kelanjutannya. Lonceng diisi database, di sini notifikasi HP-nya. */
export async function reportUnfinished(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const task = str(f, "task");
  const kind = str(f, "kind");
  const note = str(f, "note", 500);
  const date = str(f, "date");
  if (!isId(task)) return { error: "Tugas tidak ditemukan." };
  if (!isUnfinishedKind(kind)) return { error: "Pilih dulu keterangannya." };
  if (UNFINISHED[kind].must && note.length < 3) return { error: "Tulis dulu alasannya." };
  if (kind === "date" && !isDate(date)) return { error: "Pilih dulu tanggalnya." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_unfinished_report", { p_task: task, p_kind: kind, p_note: note || null, p_date: kind === "date" ? date : null });
  if (error) return fail(error);
  const r = data as { ws: string; to: string[]; title: string; body: string };
  if (r.to.length) {
    const { members, others } = await splitMembers(r.ws, r.to);
    pushUsers(members, r.title, r.body, taskUrl(r.ws, task), `lapor-${task}`);
    pushUsers(others, r.title, r.body, "/today#laporan-belum", `lapor-${task}`);
  }
  refresh(r.ws, task);
  return { message: r.to.length ? "Laporan terkirim ✓ Atasan sudah dikabari." : "Laporan tersimpan ✓" };
}

/** Waktu kerja habis: status tiap poin yang belum dicentang (SQL 125). Kartunya tetap jalan. */
export async function reportPoints(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const task = str(f, "task");
  if (!isId(task)) return { error: "Tugas tidak ditemukan." };
  const supabase = await createClient();
  const r = await submitPoints(supabase, task, readPoints(f), false);
  if (r.error || !r.data) return { error: r.error ?? "Gagal menyimpan. Coba lagi." };
  refresh(r.data.ws, task);
  const d = r.data;
  if (d.left === 0) return { message: "Semua poin sudah dicentang ✓ Sekarang tekan Pekerjaan Selesai." };
  if (d.closed) return { message: d.next ? "Tersimpan ✓ Poinnya masuk ke jadwal berikutnya." : "Tersimpan ✓ Kartu ini ditutup." };
  return { message: `Status poin tersimpan ✓${d.next ? " Sisanya dilanjutkan sesuai tanggalnya." : ""}${d.to?.length ? " Atasan sudah dikabari." : ""}` };
}

/** Atasan memutuskan: sudah dibaca, kerjakan besok, atau batalkan / lewati. */
export async function decideUnfinished(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const id = str(f, "id");
  const act = str(f, "do");
  if (!isId(id) || !["ok", "tomorrow", "cancel"].includes(act)) return { error: "Laporan tidak ditemukan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_unfinished_decide", { p_id: id, p_do: act, p_note: str(f, "note", 500) || null });
  if (error) return fail(error);
  const r = data as { ws: string; task: string; go?: string; to: string[]; title: string; body: string };
  pushUsers(r.to, r.title, r.body, taskUrl(r.ws, r.go ?? r.task), `lapor-${r.task}`);
  refresh(r.ws, r.task);
  return { message: "Tersimpan ✓ Pelapor sudah dikabari." };
}
