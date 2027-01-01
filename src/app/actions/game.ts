"use server";

import { revalidatePath } from "next/cache";
import { getMeals } from "@/lib/feed-plan-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getGame } from "@/lib/game-server";
import { getLimit } from "@/lib/plans";
import { SNACKS, isSnack, type MealKey } from "@/lib/avatar";
import { POINT_CHEST, POINT_MISSION, POINT_SNACK, type MissionKey } from "@/lib/game";
import { seasonOf } from "@/lib/season";
import { todayJakarta } from "@/lib/format";

export type ClaimResult = { ok: boolean; points?: number; error?: string };

const NOT_READY = "Poin & misi belum aktif. Admin perlu menjalankan SQL 082.";

/**
 * Ambil hadiah game hari ini. Poin dihitung di server (bukan dari klien), dan hanya bila syaratnya terpenuhi:
 *  - "misi_<kunci>": misi itu ada di daftar hari ini dan sudah beres.
 *  - "peti": ketiga misi hari ini sudah beres.
 *  - "suap_<jenis>": camilan dari aktivitas lain hari ini (SQL 147), sesuai jatah paket tumbu_camilan.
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
  } else if (kind.startsWith("suap_")) {
    const s = g.snacks?.find((x) => x.key === kind.slice(5));
    if (!s || s.state === "kosong") return { ok: false, error: "Aktivitas ini belum ada hari ini." };
    if (s.state === "kunci") return { ok: false, error: "Jatah poin camilan hari ini sudah diambil. Plus bisa mengambil semuanya." };
    if (s.state === "beres") return { ok: true, points: 0 };
    points = POINT_SNACK;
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

export type FeedResult = { ok: boolean; eaten: number; points: number; error?: string };

/**
 * Menyuapi Teman Tumbuh (SQL 166). Tanpa argumen = semua makanan yang menunggu (hari ini dan 2 hari sebelumnya).
 * Database yang memeriksa laporannya benar ada. Poin camilan hari ini ikut diambil sesuai jatah paket tumbu_camilan.
 */
export async function feedTumbu(day?: string, kind?: MealKey): Promise<FeedResult> {
  // Mode demo: tampilannya boleh dicoba, tidak ada yang disimpan.
  if (isDemoMode) return { ok: true, eaten: 1, points: 0 };
  const supabase = await createClient();
  // Hanya yang jadwalnya sudah selesai (lib/feed-plan-server.ts). Daftarnya dihitung ulang di sini, bukan dari layar.
  const ready = (await getMeals()).meals?.waiting.filter((w) => (!day || w.day === day) && (!kind || w.kind === kind)) ?? [];
  if (!ready.length) return { ok: false, eaten: 0, points: 0, error: "Makanannya belum siap. Selesaikan dulu daftarnya, ya." };
  const res = await Promise.all(ready.map((w) => supabase.rpc("tumbu_eat", { p_day: w.day, p_kind: w.kind })));
  if (res.every((r) => r.error)) return { ok: false, eaten: 0, points: 0, error: "Belum bisa menyuapi. Coba lagi sebentar lagi." };
  const eaten = res.reduce((n, r) => n + Number(r.data ?? 0), 0);
  const today = todayJakarta();
  let points = 0;
  if (!kind || (isSnack(kind) && day === today)) {
    const paid = SNACKS.filter((s) => s.points && (!kind || s.key === kind)).map((s) => s.key as string);
    const [ate, claimed, limit] = await Promise.all([
      supabase.from("tumbu_meals").select("kind").eq("day", today).in("kind", paid),
      supabase.from("game_claims").select("kind").eq("day", today).like("kind", "suap%"),
      getLimit("tumbu_camilan"),
    ]);
    const had = new Set(((claimed.data ?? []) as { kind: string }[]).map((r) => r.kind));
    const next = ((ate.data ?? []) as { kind: string }[]).map((r) => `suap_${r.kind}`).filter((k) => !had.has(k));
    const take = limit === null ? next : next.slice(0, Math.max(0, limit - had.size));
    if (take.length && !claimed.error) {
      const ins = await supabase.from("game_claims").insert(take.map((k) => ({ kind: k, points: POINT_SNACK, day: today })));
      if (!ins.error) points = take.length * POINT_SNACK;
    }
  }
  revalidatePath("/dashboard");
  revalidatePath("/today");
  revalidatePath("/kebiasaan");
  return { ok: true, eaten, points };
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
