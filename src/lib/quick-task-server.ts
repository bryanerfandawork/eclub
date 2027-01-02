import "server-only";
import { levelName } from "./activity";
import type { QuickTarget } from "./quick-task";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { canManage, getMyWsList, personName, type Person } from "./team";

/** Kartu, tugas terbuka, dan anggota satu aktivitas tim. null = bukan anggota, diarsipkan, atau aktivitas sendiri. */
export async function getQuickTarget(wsId: string): Promise<QuickTarget | null> {
  if (isDemoMode) return null;
  const ws = (await getMyWsList()).find((w) => w.id === wsId && !w.archived && !w.solo);
  if (!ws) return null;
  const db = await createClient();
  const [{ data: auth }, { data: ok }, sec, { data: tasks }, { data: people }] = await Promise.all([
    db.auth.getClaims(),
    db.rpc("ws_is_manager", { p_ws: wsId }),
    db.from("ws_sections").select("id, name").eq("workspace_id", wsId).eq("archived", false).order("sort").order("created_at"),
    // Tugas rutin tidak ikut: poin di sana berulang setiap jadwal.
    db.from("ws_tasks").select("id, title, section_id, assignee_id").eq("workspace_id", wsId).eq("status", "open").eq("archived", false).is("repeat_id", null).order("plan_date", { ascending: false }).limit(150),
    db.rpc("ws_people", { p_ws: wsId }),
  ]);
  const uid = auth?.claims?.sub ?? "";
  const manage = typeof ok === "boolean" ? ok : canManage(ws.role);
  return {
    manage,
    level: `Kartu ${levelName(ws)}`,
    sections: (sec.data ?? []) as { id: string; name: string }[],
    tasks: ((tasks ?? []) as { id: string; title: string; section_id: string | null; assignee_id: string | null }[]).filter((t) => manage || t.assignee_id === uid).map(({ id, title, section_id }) => ({ id, title, section_id })),
    people: ((people ?? []) as Person[])
      .filter((p) => p.status === "active")
      .map((p) => ({ id: p.user_id, name: p.user_id === uid ? "Saya" : personName(p) }))
      .sort((a, b) => Number(b.name === "Saya") - Number(a.name === "Saya") || a.name.localeCompare(b.name)),
  };
}
