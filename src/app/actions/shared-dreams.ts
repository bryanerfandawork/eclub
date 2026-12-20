"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";
import { pushUsers } from "@/lib/team-notify";
import type { FormState } from "./auth";

const DEMO_MSG = "Mode demo: data belum bisa disimpan.";
const NO_SQL = "Fitur Mimpi Bersama belum aktif (SQL 106 belum dijalankan).";

function err(e: { message?: string; code?: string } | null) {
  if (!e) return undefined;
  if (e.code === "PGRST202" || e.code === "42883") return NO_SQL;
  return e.message && !/violates|syntax|null value/i.test(e.message) ? e.message : "Gagal menyimpan. Coba lagi.";
}

function refresh(id: string) {
  revalidatePath("/goals");
  revalidatePath(`/goals/${id}`);
  revalidatePath("/keuangan");
}

/** Kabari HP semua orang di mimpi ini (lonceng sudah diisi oleh database). */
async function pushDream(id: string, title: string, body: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data } = await supabase.rpc("dream_shared_view", { p_dream: id });
  const v = data as { members?: { user_id: string; status: string }[] } | null;
  const ids = (v?.members ?? []).filter((m) => m.status !== "pending" && m.user_id !== user?.id).map((m) => m.user_id);
  pushUsers(ids, title, body, `/goals/${id}`, `mimpi-${id}`);
}

export async function inviteToDream(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const id = String(fd.get("dream_id"));
  const username = String(fd.get("username") ?? "").trim();
  if (!username) return { error: "Tulis username teman." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dream_share_invite", { p_dream: id, p_username: username });
  if (error) return { error: err(error) };
  if (data) pushUsers([data as string], "🌟 Ajakan mimpi bersama", "Ada teman yang mengajak Anda mewujudkan mimpi bersama.", `/goals/${id}`);
  refresh(id);
  return { message: `Ajakan terkirim ke @${username.replace(/^@/, "")}. Mereka tinggal menekan Terima.` };
}

export async function respondDream(fd: FormData) {
  if (isDemoMode) return;
  const id = String(fd.get("dream_id"));
  const accept = fd.get("accept") === "1";
  const supabase = await createClient();
  const { error } = await supabase.rpc("dream_share_respond", { p_dream: id, p_accept: accept });
  if (!error && accept) await pushDream(id, "🤝 Anggota baru di mimpi bersama", "Ada teman yang baru ikut. Yuk mulai menabung bareng!");
  refresh(id);
}

export async function removeFromDream(fd: FormData) {
  if (isDemoMode) return;
  const id = String(fd.get("dream_id"));
  const supabase = await createClient();
  await supabase.rpc("dream_share_remove", { p_dream: id, p_user: String(fd.get("user_id")) });
  refresh(id);
}

export async function contributeDream(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const id = String(fd.get("dream_id"));
  const n = Number(String(fd.get("amount") ?? "").replace(/[^\d]/g, ""));
  if (!n) return { error: "Masukkan nominal." };
  const amount = fd.get("dir") === "out" ? -n : n;
  const pocket = String(fd.get("pocket_id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("dream_share_contrib", {
    p_dream: id,
    p_amount: amount,
    p_place: String(fd.get("place") ?? "").slice(0, 60),
    p_pocket: pocket || null,
    p_note: String(fd.get("note") ?? "").slice(0, 140),
  });
  if (error) return { error: err(error) };
  await pushDream(id, amount > 0 ? "💰 Ada setoran baru di mimpi bersama" : "↩️ Ada yang mengambil tabungan mimpi bersama", "Buka untuk melihat siapa dan berapa.");
  refresh(id);
  return { message: amount > 0 ? "Setoran tercatat. Teman-teman ikut dikabari 🎉" : "Pengambilan tercatat." };
}

export async function addSharedAction(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO_MSG };
  const id = String(fd.get("dream_id"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("dream_share_action_add", { p_dream: id, p_title: String(fd.get("title") ?? "") });
  if (error) return { error: err(error) };
  refresh(id);
  return { message: "ok" };
}

export async function toggleSharedAction(fd: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.rpc("dream_share_action_toggle", { p_action: String(fd.get("id")) });
  refresh(String(fd.get("dream_id")));
}
