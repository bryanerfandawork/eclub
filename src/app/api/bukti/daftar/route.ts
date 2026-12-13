import { NextResponse } from "next/server";
import { getMe } from "@/lib/me";
import { createAdminClient } from "@/lib/supabase/admin";
import { accessibleProofs } from "@/lib/proof-access";

export const dynamic = "force-dynamic";

/** Daftar bukti di Drive EClub yang boleh saya backup, dikelompokkan per aktivitas / keuangan. */
export async function GET(req: Request) {
  const { user } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ groups: [] });
  await admin.rpc("proof_files_refresh").then(() => undefined, () => undefined);
  const sp = new URL(req.url).searchParams;
  const rows = await accessibleProofs(admin, user.id, { ws: sp.get("ws"), task: sp.get("task"), kind: sp.get("kind") });

  const wsIds = [...new Set(rows.map((r) => r.workspace_id).filter((v): v is string => !!v))];
  const taskIds = [...new Set(rows.map((r) => r.task_id).filter((v): v is string => !!v))];
  const [{ data: ws }, { data: tasks }] = await Promise.all([
    wsIds.length ? admin.from("workspaces").select("id, name").in("id", wsIds) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    taskIds.length ? admin.from("ws_tasks").select("id, title").in("id", taskIds) : Promise.resolve({ data: [] as { id: string; title: string }[] }),
  ]);
  const wsName = new Map((ws ?? []).map((w) => [w.id as string, w.name as string]));
  const taskName = new Map((tasks ?? []).map((x) => [x.id as string, x.title as string]));

  type G = { key: string; title: string; kind: string; files: unknown[] };
  const groups = new Map<string, G>();
  for (const r of rows) {
    const key = r.kind === "tugas" && r.workspace_id ? `ws:${r.workspace_id}` : r.kind;
    const title = r.kind === "tugas" ? (wsName.get(r.workspace_id ?? "") ?? "Aktivitas") : r.kind === "keuangan" ? "Bukti keuangan" : "Bukti lainnya";
    if (!groups.has(key)) groups.set(key, { key, title, kind: r.kind, files: [] });
    groups.get(key)!.files.push({ id: r.id, driveId: r.drive_id, name: r.name, mime: r.mime, size: r.size, url: r.url, task: r.task_id ? (taskName.get(r.task_id) ?? null) : null, deleteAfter: r.delete_after, backedUpAt: r.backed_up_at, backupUrl: r.backup_url, folderUrl: r.backup_folder_url, createdAt: r.created_at });
  }
  return NextResponse.json({ groups: [...groups.values()] }, { headers: { "Cache-Control": "no-store" } });
}
