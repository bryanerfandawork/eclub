"use server";

import { parseYearChallenge } from "@/lib/year-challenge";
import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getGame } from "@/lib/game-server";
import { POINT_CHEST, POINT_MISSION, type MissionKey } from "@/lib/game";
import { seasonOf } from "@/lib/season";
import { todayJakarta } from "@/lib/format";

export type ClaimResult = { ok: boolean; points?: number; error?: string };

const NOT_READY = "Poin & misi belum aktif. Admin perlu menjalankan SQL 082.";

/**
 * Ambil hadiah game hari ini. Poin dihitung di server (bukan dari klien), dan hanya bila syaratnya terpenuhi:
 *  - "misi_<kunci>": misi itu ada di daftar hari ini dan sudah beres.
 *  - "peti": ketiga misi hari ini sudah beres.
 *  - "pagi": hadiah kejutan Layar Mulai Hari (khusus Plus).
 * Satu jenis hadiah sekali per hari (kunci tabel game_claims).
 */
export async function claimGame(kind: string): Promise<ClaimResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  const g = await getGame();
  if (!g.ready) return { ok: false, error: NOT_READY };
  let points = 0;
  if (kind === "peti") {
    if (!g.missions.every((m) => m.done)) return { ok: false, error: "Selesaikan ketiga misi dulu." };
    points = POINT_CHEST;
  } else if (kind === "pagi") {
    if (!g.startAllowed) return { ok: false, error: "Hadiah pagi khusus member Plus." };
    points = g.gift;
  } else if (kind.startsWith("misi_")) {
    const m = g.missions.find((x) => x.key === (kind.slice(5) as MissionKey));
    if (!m) return { ok: false, error: "Misi ini bukan untuk hari ini." };
    if (!m.done) return { ok: false, error: "Misi ini belum beres." };
    points = POINT_MISSION;
  } else {
    return { ok: false, error: "Hadiah tidak dikenal." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("game_claims").insert({ kind, points, day: g.day });
  if (error) {
    // 23505 = sudah diambil hari ini.
    if (error.code === "23505") return { ok: true, points: 0 };
    return { ok: false, error: NOT_READY };
  }
  revalidatePath("/today");
  revalidatePath("/dashboard");
  return { ok: true, points };
}

/** Nyala/matikan Layar Mulai Hari (Profil). */
export async function setStartScreen(on: boolean): Promise<{ ok: boolean; error?: string }> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { error } = await supabase.from("profiles").update({ start_screen: on }).eq("id", user.id);
  if (error) return { ok: false, error: NOT_READY };
  revalidatePath("/profile");
  return { ok: true };
}

/** Ikut / keluar dari Papan Juara mingguan (SQL 086). Bawaan: tidak ikut. */
export async function setLeaderboard(on: boolean): Promise<{ ok: boolean; error?: string }> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  const { error } = await supabase.from("profiles").update({ leaderboard: on }).eq("id", user.id);
  if (error) return { ok: false, error: "Papan Juara aktif setelah admin menjalankan SQL 086." };
  revalidatePath("/juara");
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Ambil hadiah Musim: jalur biasa (semua) atau jalur emas (Plus). Dicek lagi di database (SQL 089). */
export async function claimSeason(gold: boolean): Promise<ClaimResult> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  const supabase = await createClient();
  const key = seasonOf(todayJakarta()).key;
  const { data, error } = await supabase.rpc("season_claim", { p_key: key, p_gold: gold });
  if (error) return { ok: false, error: /does not exist|schema cache/i.test(error.message) ? "Musim aktif setelah admin menjalankan SQL 089." : error.message.replace(/^.*?:\s*/, "") };
  revalidatePath("/dashboard");
  revalidatePath("/avatar/toko");
  return { ok: true, points: Number(data ?? 0) };
}

/** Mulai / ganti / hentikan tantangan "Wujudkan mimpi" (gratis). years 0 = hentikan. Mimpi yang sama = tanggal mulai tetap. */
export async function setYearChallenge(years: number, dreamId: string): Promise<{ ok: boolean; error?: string }> {
  if (isDemoMode) return { ok: false, error: "Mode demo." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };
  let value: Record<string, unknown> | null = null;
  if (years) {
    if (![1, 3, 5].includes(years)) return { ok: false, error: "Pilih 1, 3, atau 5 tahun." };
    const { data: d } = await supabase.from("dreams").select("id").eq("id", dreamId).eq("user_id", user.id).maybeSingle();
    if (!d) return { ok: false, error: "Pilih salah satu mimpi Anda." };
    const { data: p } = await supabase.from("profiles").select("year_challenge").eq("id", user.id).maybeSingle();
    const old = parseYearChallenge(p?.year_challenge);
    value = { years, dream_id: dreamId, start: old?.dream_id === dreamId ? old.start : todayJakarta() };
  }
  const { error } = await supabase.from("profiles").update({ year_challenge: value }).eq("id", user.id);
  if (error) return { ok: false, error: /column|schema cache/i.test(error.message) ? "Tantangan ini aktif setelah admin menjalankan SQL 089." : "Gagal menyimpan." };
  revalidatePath("/dashboard");
  revalidatePath("/tantangan", "layout");
  return { ok: true };
}
