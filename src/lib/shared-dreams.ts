import "server-only";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/** Mimpi Bersama (SQL 105). Semua fungsi aman dipanggil sebelum SQL dijalankan (hasil kosong). */
export type SharedRole = "owner" | "member" | "pending";
export type SharedMember = { user_id: string; name: string; username: string | null; status: "owner" | "pending" | "accepted"; total: number };
export type SharedContrib = { id: string; user_id: string; name: string; amount: number; place: string | null; note: string | null; created_at: string };
export type SharedAction = { id: string; title: string; done: boolean; done_by: string | null };
export type SharedDream = {
  id: string; owner_id: string; title: string; category: string; why: string | null;
  target_amount: number | null; saved_amount: number; target_date: string | null; status: "active" | "achieved" | "paused";
};
export type SharedView = { role: SharedRole; dream: SharedDream; members: SharedMember[]; contribs: SharedContrib[]; actions: SharedAction[] };
export type SharedListItem = { id: string; title: string; category: string; target_amount: number | null; saved_amount: number; target_date: string | null; status: string; owner_name: string; my_status: "pending" | "accepted" };

export async function getSharedView(id: string): Promise<SharedView | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dream_shared_view", { p_dream: id });
  if (error || !data) return null;
  const v = data as SharedView;
  v.dream.saved_amount = Number(v.dream.saved_amount) || 0;
  v.dream.target_amount = v.dream.target_amount == null ? null : Number(v.dream.target_amount);
  v.members = v.members.map((m) => ({ ...m, total: Number(m.total) || 0 }));
  v.contribs = v.contribs.map((c) => ({ ...c, amount: Number(c.amount) || 0 }));
  return v;
}

export async function getSharedWithMe(): Promise<SharedListItem[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dreams_shared_with_me");
  if (error || !data) return [];
  return (data as SharedListItem[]).map((d) => ({ ...d, saved_amount: Number(d.saved_amount) || 0, target_amount: d.target_amount == null ? null : Number(d.target_amount) }));
}

/** Id mimpi milik saya yang punya anggota (untuk label "Bersama" di daftar mimpi). */
export async function getMySharedIds(): Promise<Set<string>> {
  if (isDemoMode) return new Set();
  const supabase = await createClient();
  const { data, error } = await supabase.from("dream_members").select("dream_id").neq("user_id", (await supabase.auth.getUser()).data.user?.id ?? "");
  return new Set(error ? [] : (data ?? []).map((r) => r.dream_id as string));
}

export async function myId(): Promise<string> {
  if (isDemoMode) return "";
  const supabase = await createClient();
  return (await supabase.auth.getUser()).data.user?.id ?? "";
}
