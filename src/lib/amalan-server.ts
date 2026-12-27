import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getAccount, getLimit, isAdmin } from "./plans";
import { getDreams } from "./data";
import { todayJakarta } from "./format";
import { getFaith } from "./ikhtiar-server";
import type { AmalanKind, AmalanMode, AmalanReport } from "./amalan";

export const AMALAN_POINTS = 2;
export const AMALAN_POINT_TIMES = 3;

/** Isi permainan mengikuti pilihan agama di Ikhtiar Langit. Belum memilih = umum, tidak dianggap Islam (Ridha, 27 Des 2026). */
export const getAmalanMode = cache(async (): Promise<AmalanMode> => {
  const f = await getFaith();
  return f === "islam" ? "islam" : "umum";
});

/** Poin Amalan Baik: hanya 3 yang pertama setiap hari, dipakai bersama oleh permainan dan penghitung. */
export async function claimAmalanPoints(): Promise<number> {
  const supabase = await createClient();
  const day = todayJakarta();
  const { data } = await supabase.from("game_claims").select("kind").eq("day", day).like("kind", "amalan_%");
  const taken = new Set((data ?? []).map((r) => r.kind as string));
  const n = Array.from({ length: AMALAN_POINT_TIMES }, (_, i) => i + 1).find((x) => !taken.has(`amalan_${x}`));
  if (!n) return 0;
  const { error } = await supabase.from("game_claims").insert({ kind: `amalan_${n}`, points: AMALAN_POINTS, day });
  return error ? 0 : AMALAN_POINTS;
}

export type AmalanState = {
  mode: AmalanMode;
  /** false = SQL 100 belum dijalankan: game tetap bisa dimainkan, hasil tidak disimpan. */
  ready: boolean;
  /** Plus/Pro/Trial/admin: semua jenis, permainan, level, laporan. */
  full: boolean;
  /** Batas main per hari untuk akun Gratis (null = tanpa batas). */
  limit: number | null;
  /** Permainan hari ini (tanpa hitungan Ikhtiar Langit, supaya batas main tidak ikut habis). */
  playedToday: number;
  /** Tugas Aktivitas & rencana pribadi hari ini (belum selesai), untuk afirmasi pribadi. */
  tasks: string[];
  dreams: string[];
  report: AmalanReport | null;
};

export const getAmalanState = cache(async (): Promise<AmalanState> => {
  const [limit, account] = await Promise.all([getLimit("amalan_game"), getAccount()]);
  const full = account.tier !== "free" || isAdmin(account.role);
  const dreams = (await getDreams()).filter((d) => d.status !== "achieved" && d.status !== "paused").map((d) => d.title);
  const mode = await getAmalanMode();
  const empty: AmalanState = { mode, ready: false, full, limit, playedToday: 0, tasks: [], dreams, report: null };
  if (isDemoMode) return { ...empty, ready: true, tasks: ["presentasi ke klien", "posting promo"] };
  const { user } = await getMe();
  if (!user) return empty;
  const supabase = await createClient();
  const today = todayJakarta();
  const from = todayJakarta(-6);
  const [logs, ws, plans] = await Promise.all([
    supabase.from("amalan_logs").select("day, kind, said, game").eq("user_id", user.id).gte("day", from).lte("day", today).limit(500),
    supabase.from("ws_tasks").select("title").eq("assignee_id", user.id).neq("status", "done").lte("due_date", today).gte("due_date", from).order("due_date", { ascending: false }).limit(5),
    supabase.from("daily_actions").select("title").eq("action_date", today).eq("done", false).limit(5),
  ]);
  const tasks = [...((ws.data ?? []) as { title: string }[]), ...((plans.data ?? []) as { title: string }[])].map((t) => t.title).filter(Boolean);
  if (logs.error) return { ...empty, tasks };
  const rows = (logs.data ?? []) as { day: string; kind: AmalanKind; said: number; game: string }[];
  const playedToday = rows.filter((r) => r.day === today && r.game !== "ikhtiar").length;
  let report: AmalanReport | null = null;
  if (full) {
    const days = Array.from({ length: 7 }, (_, i) => {
      const day = todayJakarta(i - 6);
      return { day, n: rows.filter((r) => r.day === day).length };
    });
    const byKind: Record<AmalanKind, number> = { dzikir: 0, doa: 0, afirmasi: 0 };
    for (const r of rows) byKind[r.kind] = (byKind[r.kind] ?? 0) + 1;
    report = { days, total: rows.length, byKind, said: rows.reduce((s, r) => s + Number(r.said || 0), 0) };
  }
  return { mode, ready: true, full, limit, playedToday, tasks, dreams, report };
});
