import { NextResponse } from "next/server";
import { getMe } from "@/lib/me";
import { createClient } from "@/lib/supabase/server";
import { PART_KEYS } from "@/lib/backup-spec";

export const dynamic = "force-dynamic";

const driveUrl = (v: unknown) => (typeof v === "string" && /^https:\/\/drive\.google\.com\/\S+$/.test(v) && v.length <= 300 ? v : null);
const num = (v: unknown) => Math.max(0, Math.min(10_000_000, Math.round(Number(v) || 0)));

/** Backup manual selesai: simpan riwayat + "Backup terakhir" (SQL 108). */
export async function POST(req: Request) {
  const { user } = await getMe();
  if (!user) return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const parts = Array.isArray(b.parts) ? b.parts.filter((p): p is string => typeof p === "string" && (PART_KEYS as string[]).includes(p)) : [];
  const folder = driveUrl(b.folderUrl);
  const status = b.status === "failed" ? "failed" : b.status === "partial" ? "partial" : "ok";
  const error = typeof b.error === "string" ? b.error.slice(0, 300) : null;
  const db = await createClient();
  const now = new Date().toISOString();
  const run = await db.from("backup_runs").insert({ user_id: user.id, mode: "manual", parts, folder_url: folder, rows_count: num(b.rows), files_count: num(b.files), proofs_count: num(b.proofs), status, error });
  if (run.error) return NextResponse.json({ error: /backup_runs/.test(run.error.message) ? "Jalankan SQL 108 dulu." : "Gagal menyimpan riwayat backup." }, { status: 500 });
  if (status !== "failed") {
    await db.from("backup_settings").upsert({ user_id: user.id, parts, last_at: now, last_mode: "manual", last_folder_url: folder, last_rows: num(b.rows), last_files: num(b.files), last_error: status === "partial" ? error : null, updated_at: now });
  } else {
    await db.from("backup_settings").upsert({ user_id: user.id, last_error: error ?? "Backup gagal.", updated_at: now });
  }
  return NextResponse.json({ ok: true, at: now });
}
