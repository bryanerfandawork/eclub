"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";
import { hourWib, todayJakarta } from "@/lib/format";
import { AMALAN_POINTS, AMALAN_POINT_TIMES, getAmalanState } from "@/lib/amalan-server";
import { addDzikirToChallenge } from "./challenge";
import { DOA, DZIKIR, GAMES, afirmasiList, type AmalanKind, type AmalanMode, type GameKey } from "@/lib/amalan";

/** Simpan pilihan mode (islam / umum) di profil (SQL 101). Gagal sebelum SQL = cukup tersimpan di HP. */
export async function setAmalanMode(mode: AmalanMode): Promise<{ ok: boolean }> {
  if (isDemoMode || (mode !== "islam" && mode !== "umum")) return { ok: false };
  const { user } = await getMe();
  if (!user) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ amalan_mode: mode }).eq("id", user.id);
  if (error) return { ok: false };
  revalidatePath("/amalan");
  revalidatePath("/dashboard");
  return { ok: true };
}

export type AmalanResult = { ok: boolean; points?: number; saved?: boolean; error?: string; left?: number | null };

const PERSONAL = /^af_(tugas|mimpi|ai)_[0-9]$/;

/**
 * Simpan satu permainan Doa & Afirmasi yang selesai (SQL 100). Hak paket dicek lagi di server:
 * Gratis: batas 0 = tidak bisa main (khusus Plus ke atas). Bila >0: Afirmasi dasar + Lompat level 1, maks N kali/hari.
 * Poin: 5 untuk 3 permainan pertama tiap hari (game_claims amalan_1..3).
 */
export async function saveAmalan(input: { kind: AmalanKind; item: string; label: string; target: number; said: number; game: GameKey; level: number; seconds: number }): Promise<AmalanResult> {
  if (isDemoMode) return { ok: true, saved: false };
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const st = await getAmalanState();
  const kind = input.kind;
  if (!["dzikir", "doa", "afirmasi"].includes(kind) || !(input.game in GAMES)) return { ok: false, error: "Permainan tidak dikenal." };
  const known = [...DZIKIR, ...DOA, ...afirmasiList("L"), ...afirmasiList("P")].find((i) => i.key === input.item && i.kind === kind);
  if (!known && !(kind === "afirmasi" && PERSONAL.test(input.item))) return { ok: false, error: "Bacaan tidak dikenal." };
  if (!st.full) {
    if (st.limit === 0) return { ok: false, error: "Main Doa & Afirmasi khusus member Plus ke atas.", left: 0 };
    if (!known?.free || !GAMES[input.game].free || input.level !== 1) return { ok: false, error: "Pilihan ini khusus member Plus." };
    if (st.limit !== null && st.playedToday >= st.limit) return { ok: false, error: `Hari ini sudah ${st.limit} kali main. Besok bisa main lagi, atau buka Plus untuk main sepuasnya.`, left: 0 };
  }
  if (!st.ready) return { ok: true, saved: false };
  const target = Math.max(1, Math.min(1000, Math.round(input.target)));
  const row = {
    kind,
    item: input.item,
    label: String(known?.latin ?? input.label).replace(/\s+/g, " ").trim().slice(0, 120) || "Afirmasi",
    target,
    said: Math.max(0, Math.min(target, Math.round(input.said))),
    game: input.game,
    level: Math.max(1, Math.min(3, Math.round(input.level))),
    seconds: Math.max(0, Math.min(7200, Math.round(input.seconds))),
    day: todayJakarta(),
  };
  const supabase = await createClient();
  const { error } = await supabase.from("amalan_logs").insert(row);
  if (error) return { ok: false, error: "Belum bisa menyimpan. Coba lagi sebentar." };
  if (kind === "dzikir") await addDzikirToChallenge(row.said);
  let points = 0;
  const n = st.playedToday + 1;
  if (n <= AMALAN_POINT_TIMES) {
    const { error: e2 } = await supabase.from("game_claims").insert({ kind: `amalan_${n}`, points: AMALAN_POINTS, day: row.day });
    if (!e2) points = AMALAN_POINTS;
  }
  revalidatePath("/amalan");
  revalidatePath("/dashboard");
  revalidatePath("/today");
  return { ok: true, saved: true, points, left: st.full || st.limit === null ? null : Math.max(0, st.limit - n) };
}

export type AmalanReminder = { show: boolean; session?: "pagi" | "sore"; mode?: AmalanMode | null };

/**
 * Pengingat pop-up Doa & Afirmasi. Pagi 04-10, sore 15-17 (WIB, sama dengan sapaan aplikasi).
 * Tidak muncul bila sudah main di sesi yang sama, di luar jam itu, atau akun belum boleh main.
 */
export async function amalanReminder(): Promise<AmalanReminder> {
  if (isDemoMode) return { show: false };
  const h = hourWib();
  const session = h >= 4 && h < 11 ? "pagi" : h >= 15 && h < 18 ? "sore" : null;
  if (!session) return { show: false };
  const { user } = await getMe();
  if (!user) return { show: false };
  const st = await getAmalanState();
  if (!st.ready || (!st.full && st.limit === 0)) return { show: false };
  const supabase = await createClient();
  // Sedang menjalani tantangan ibadah: Mode Fokus sudah mengingatkan, jadi pop-up ini diam.
  const { count } = await supabase.from("challenges").select("id", { count: "exact", head: true }).eq("status", "active").eq("category", "ibadah");
  if (count) return { show: false };
  const { data } = await supabase.from("amalan_logs").select("created_at").eq("user_id", user.id).eq("day", todayJakarta()).limit(50);
  const done = ((data ?? []) as { created_at: string }[]).some((r) => {
    const x = hourWib(new Date(r.created_at));
    return session === "pagi" ? x >= 4 && x < 11 : x >= 11 && x < 18;
  });
  return done ? { show: false } : { show: true, session, mode: st.mode };
}
