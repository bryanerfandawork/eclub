import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type ProofRow = {
  id: string; drive_id: string; url: string; owner_id: string; name: string | null; mime: string | null; size: number | null;
  kind: "tugas" | "keuangan" | "lain"; workspace_id: string | null; task_id: string | null; tx_id: string | null;
  delete_after: string | null; backed_up_at: string | null; backup_url: string | null; backup_folder_url: string | null; created_at: string;
};
export const PROOF_COLS = "id, drive_id, url, owner_id, name, mime, size, kind, workspace_id, task_id, tx_id, delete_after, backed_up_at, backup_url, backup_folder_url, created_at";

/**
 * Bukti yang boleh di-backup oleh `me`: miliknya sendiri, bukti di aktivitas yang ia pimpin
 * (pemilik / Pengelola), dan nota di transaksi / buku keuangan miliknya.
 */
export async function accessibleProofs(admin: SupabaseClient, me: string, f: { ws?: string | null; task?: string | null; kind?: string | null; ids?: string[] } = {}): Promise<ProofRow[]> {
  const [{ data: lead }, { data: books }] = await Promise.all([
    admin.from("workspace_members").select("workspace_id").eq("user_id", me).eq("status", "active").in("role", ["owner", "admin"]),
    admin.from("fin_books").select("id").eq("owner_id", me),
  ]);
  const wsIds = (lead ?? []).map((r) => r.workspace_id as string);
  const { data: owned } = await admin.from("workspaces").select("id").eq("owner_id", me);
  for (const w of owned ?? []) if (!wsIds.includes(w.id as string)) wsIds.push(w.id as string);

  const sel = () => {
    let s = admin.from("proof_files").select(PROOF_COLS).is("deleted_at", null).order("created_at", { ascending: true }).limit(1000);
    if (f.ws) s = s.eq("workspace_id", f.ws);
    if (f.task) s = s.eq("task_id", f.task);
    if (f.kind) s = s.eq("kind", f.kind);
    if (f.ids?.length) s = s.in("id", f.ids);
    return s;
  };
  const parts = await Promise.all([
    sel().eq("owner_id", me),
    wsIds.length ? sel().in("workspace_id", wsIds) : Promise.resolve({ data: [] }),
  ]);
  const rows = new Map<string, ProofRow>();
  for (const p of parts) for (const r of (p.data ?? []) as ProofRow[]) rows.set(r.id, r);

  // Nota di buku keuangan milik saya yang dicatat orang lain (pengelola buku).
  const bookIds = (books ?? []).map((b) => b.id as string);
  if (bookIds.length && (!f.kind || f.kind === "keuangan") && !f.ws && !f.task) {
    const { data: txs } = await admin.from("fin_transactions").select("id").in("book_id", bookIds).not("proof_url", "is", null).limit(2000);
    const txIds = (txs ?? []).map((t) => t.id as string);
    if (txIds.length) {
      let s = admin.from("proof_files").select(PROOF_COLS).is("deleted_at", null).in("tx_id", txIds).limit(1000);
      if (f.ids?.length) s = s.in("id", f.ids);
      const { data } = await s;
      for (const r of (data ?? []) as ProofRow[]) rows.set(r.id, r);
    }
  }
  return [...rows.values()];
}
