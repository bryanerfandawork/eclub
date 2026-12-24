import "server-only";
import type { createClient } from "./supabase/server";
import { pushUsers, splitMembers, taskUrl } from "./team-notify";
import { POINT, type PointChoice, type PointRow } from "./unfinished";

type Db = Awaited<ReturnType<typeof createClient>>;
type Sent = { ws: string; left: number; next?: string | null; closed?: boolean; to?: string[]; title?: string; body?: string; handed?: string[]; who?: string; task_title?: string; ws_name?: string };

/** Baca isian status per poin (JSON di kolom "points"). Isi yang tidak dikenal dibuang; database memeriksa sisanya. */
export function readPoints(f: FormData): PointRow[] {
  let raw: unknown;
  try {
    raw = JSON.parse(String(f.get("points") ?? "[]"));
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 300).flatMap((x: Record<string, unknown>) => {
    const to = String(x?.do ?? "");
    if (!x || typeof x.id !== "string" || !(to in POINT)) return [];
    return [{ id: x.id, do: to as PointChoice, note: String(x.note ?? "").trim().slice(0, 300), date: String(x.date ?? ""), to: String(x.to ?? "") }];
  });
}

/**
 * Simpan status per poin (SQL 125) + kabari HP atasan dan yang dititipi. Loncengnya diisi database.
 * finish = true dari Pekerjaan Selesai (sisa poin pindah ke kartu lanjutan), false dari Stop kerja / lapor.
 */
export async function submitPoints(supabase: Db, task: string, rows: PointRow[], finish: boolean): Promise<{ error?: string; data?: Sent }> {
  const { data, error } = await supabase.rpc("ws_points_submit", { p_task: task, p_rows: rows, p_finish: finish });
  if (error) return { error: error.code === "P0001" && error.message ? error.message : error.code === "PGRST202" ? "Status per poin aktif setelah SQL 125 dijalankan." : "Gagal menyimpan status poin. Coba lagi." };
  const r = data as Sent;
  if (r.to?.length && r.title) {
    const { members, others } = await splitMembers(r.ws, r.to);
    pushUsers(members, r.title, r.body ?? "", taskUrl(r.ws, task), `lapor-${task}`);
    pushUsers(others, r.title, r.body ?? "", "/today#laporan-belum", `lapor-${task}`);
  }
  if (r.handed?.length) pushUsers(r.handed, `🤝 Titipan pekerjaan · ${r.ws_name ?? "Aktivitas"}`, `${r.who ?? "Anggota"} menitipkan poin dari: ${r.task_title ?? "tugas"}`, "/today", `titip-${task}`);
  return { data: r };
}
