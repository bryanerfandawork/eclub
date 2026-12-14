import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendPushToSubs } from "./push";
import { deleteFile, eclubToken } from "./drive-eclub";

type Row = { id: string; drive_id: string; owner_id: string; kind: string; workspace_id: string | null; tx_id: string | null; delete_after: string; reminded_at: string | null; reminded2_at: string | null; backed_up_at: string | null; backup_url: string | null };

const day = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" });

/**
 * Harian (cron pagi): hubungkan bukti ke tugas/transaksi, kirim pengingat sebelum dihapus,
 * lalu hapus dari Drive EClub yang sudah lewat waktunya (SQL 080).
 *  - Bukti tugas: 7 hari setelah tugas diarsip. Pengingat saat diarsip + H-1 ke pemilik aktivitas.
 *  - Bukti keuangan: 6 bulan setelah dicatat. Pengingat H-7 + H-1 ke pemilik catatan.
 *  - Sudah di-backup: tetap dihapus dari Drive EClub, link di aplikasi diganti link backup.
 */
export async function runProofRetention(admin: SupabaseClient): Promise<{ reminded: number; deleted: number }> {
  const ref = await admin.rpc("proof_files_refresh");
  if (ref.error) return { reminded: 0, deleted: 0 }; // SQL 080 belum dijalankan
  const now = Date.now();
  const soon = new Date(now + 7 * 864e5).toISOString();
  const { data } = await admin
    .from("proof_files")
    .select("id, drive_id, owner_id, kind, workspace_id, tx_id, delete_after, reminded_at, reminded2_at, backed_up_at, backup_url")
    .is("deleted_at", null)
    .not("delete_after", "is", null)
    .lte("delete_after", soon)
    .limit(3000);
  const rows = (data ?? []) as Row[];

  // ---- Pengingat (hanya yang belum di-backup) ----
  const wsIds = [...new Set(rows.map((r) => r.workspace_id).filter((v): v is string => !!v))];
  const txIds = [...new Set(rows.map((r) => r.tx_id).filter((v): v is string => !!v))];
  const [{ data: ws }, { data: txs }] = await Promise.all([
    wsIds.length ? admin.from("workspaces").select("id, name, owner_id").in("id", wsIds) : Promise.resolve({ data: [] as { id: string; name: string; owner_id: string }[] }),
    txIds.length ? admin.from("fin_transactions").select("id, user_id").in("id", txIds) : Promise.resolve({ data: [] as { id: string; user_id: string }[] }),
  ]);
  const wsMap = new Map((ws ?? []).map((w) => [w.id as string, w as { id: string; name: string; owner_id: string }]));
  const txUser = new Map((txs ?? []).map((t) => [t.id as string, t.user_id as string]));

  type Note = { user: string; title: string; body: string; url: string; first: string[]; second: string[] };
  const notes = new Map<string, Note>();
  for (const r of rows) {
    if (r.backed_up_at) continue;
    const left = new Date(r.delete_after).getTime() - now;
    const first = !r.reminded_at && (r.kind === "tugas" || left <= 7 * 864e5);
    const second = !!r.reminded_at && !r.reminded2_at && left <= 1.5 * 864e5;
    if (!first && !second) continue;
    const w = r.workspace_id ? wsMap.get(r.workspace_id) : undefined;
    const user = r.kind === "tugas" && w ? w.owner_id : r.kind === "keuangan" && r.tx_id ? (txUser.get(r.tx_id) ?? r.owner_id) : r.owner_id;
    const key = `${user}|${r.kind}|${r.workspace_id ?? ""}`;
    if (!notes.has(key)) {
      const url = r.kind === "tugas" && w ? `/bukti?ws=${w.id}` : `/bukti?kind=${r.kind}`;
      const where = r.kind === "tugas" && w ? `di ${w.name}` : r.kind === "keuangan" ? "keuangan" : "";
      notes.set(key, { user, title: `Bukti ${where} akan dihapus ${day(r.delete_after)}`.replace(/\s+/g, " "), body: "", url, first: [], second: [] });
    }
    const n = notes.get(key)!;
    (first ? n.first : n.second).push(r.id);
  }
  let reminded = 0;
  for (const n of notes.values()) {
    const count = n.first.length + n.second.length;
    n.body = `${count} file bukti belum di-backup. Tekan untuk menyimpannya ke Google Drive Anda sebelum dihapus otomatis.`;
    await admin.from("notifications").insert({ user_id: n.user, title: n.title, body: n.body, url: n.url });
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", n.user);
    if (subs?.length) await sendPushToSubs(admin, subs, { title: n.title, body: n.body, url: n.url, tag: `bukti-${n.url}` }).catch(() => 0);
    const at = new Date().toISOString();
    if (n.first.length) await admin.from("proof_files").update({ reminded_at: at }).in("id", n.first);
    if (n.second.length) await admin.from("proof_files").update({ reminded2_at: at }).in("id", n.second);
    reminded++;
  }

  // ---- Hapus yang sudah lewat waktunya ----
  const due = rows.filter((r) => new Date(r.delete_after).getTime() <= now).slice(0, 150);
  let deleted = 0;
  if (due.length) {
    const t = await eclubToken();
    if (t) {
      for (const r of due) {
        if (!(await deleteFile(t, r.drive_id))) continue;
        if (r.backup_url) await admin.rpc("proof_files_swap", { p_id: r.id });
        await admin.from("proof_files").update({ deleted_at: new Date().toISOString() }).eq("id", r.id);
        deleted++;
      }
    }
  }
  return { reminded, deleted };
}
