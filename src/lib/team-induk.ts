import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";

/** Aktivitas Induk (SQL 059): aktivitas pimpinan memantau aktivitas anak (tim di bawahnya). */

export type ParentInfo = {
  parent_id: string;
  name: string;
  icon: string | null;
  status: "pending" | "active";
  created_at: string;
  goals: { id: string; title: string; unit: string | null; target_value: number | null }[];
};

export type ChildStats = { total: number; done: number; open: number; late: number; done_week: number; busiest: { name: string; open: number } | null };
export type ChildCard = {
  id: string;
  name: string;
  icon: string | null;
  kind: string;
  kind_label: string | null;
  archived: boolean;
  status: "pending" | "active";
  requested_at: string;
  owner: string;
  members: number;
  stats: ChildStats | null;
};
export type ChildGoal = { id: string; workspace_id: string; title: string; target_value: number | null; current_value: number; unit: string | null; status: string; parent_goal_id: string };
export type Children = { allowed: boolean; children: ChildCard[]; goals: ChildGoal[] };

export type ChildTask = {
  id: string;
  title: string;
  status: "open" | "done" | "review";
  who: string;
  helpers: number;
  plan_date: string;
  due_date: string | null;
  important: boolean;
  started_at: string | null;
  done_at: string | null;
  section: string | null;
  repeat_id: string | null;
};

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);

/** Progres tim (%): tugas selesai dari semua tugas yang tidak dibatalkan. */
export const childPct = (s: ChildStats | null) => (s && s.total ? Math.round((s.done / s.total) * 100) : 0);

/** Induk aktivitas ini (bila ada). null = tidak punya induk, atau SQL 059 belum dijalankan. */
async function getParentInfoRaw(ws: string): Promise<ParentInfo | null | undefined> {
  if (isDemoMode || !isId(ws)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_parent_info", { p_ws: ws });
  // undefined = fitur belum aktif (SQL 059 belum dijalankan).
  if (error) return undefined;
  if (!data) return null;
  const d = data as ParentInfo;
  return { ...d, goals: (d.goals ?? []).map((g) => ({ ...g, target_value: g.target_value === null ? null : Number(g.target_value) })) };
}
export const getParentInfo = cache(getParentInfoRaw);

/** Tim di bawah aktivitas ini, untuk pemilik & Pengelola. null = bukan pengelola / SQL belum jalan. */
async function getChildrenRaw(ws: string): Promise<Children | null> {
  if (isDemoMode || !isId(ws)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_children", { p_parent: ws });
  if (error || !data) return null;
  const d = data as Children;
  return {
    allowed: !!d.allowed,
    children: d.children ?? [],
    goals: (d.goals ?? []).map((g) => ({ ...g, target_value: g.target_value === null ? null : Number(g.target_value), current_value: Number(g.current_value) })),
  };
}
export const getChildren = cache(getChildrenRaw);

export async function getChildTasks(parent: string, child: string): Promise<ChildTask[] | null> {
  if (isDemoMode || !isId(parent) || !isId(child)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ws_child_tasks", { p_parent: parent, p_child: child });
  return error ? null : ((data ?? []) as ChildTask[]);
}

/** Aktivitas yang bisa dipilih sebagai induk: yang saya ikuti, bukan dirinya sendiri dan belum diarsipkan. */
export async function getParentChoices(ws: string, mine: { id: string; name: string; archived: boolean; icon?: string | null; solo?: boolean }[]) {
  if (isDemoMode) return [];
  const supabase = await createClient();
  // Jangan tawarkan anak-anak aktivitas ini (mencegah putaran; database juga menolak).
  const { data } = await supabase.from("ws_links").select("child_id").eq("parent_id", ws);
  const kids = new Set(((data ?? []) as { child_id: string }[]).map((r) => r.child_id));
  return mine.filter((w) => w.id !== ws && !w.archived && !w.solo && !kids.has(w.id)).map((w) => ({ id: w.id, name: `${w.icon ?? "📁"} ${w.name}` }));
}
