import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getLimit } from "./plans";
import { getConsistency } from "./data";
import { todayJakarta } from "./format";
import { POINT_FULL_DAY, POINT_REPORT, levelOf, missionDone, missionsOf, morningGift, type GameState } from "./game";

/**
 * Poin, level, misi harian (SQL 082). Hanya MEMBACA: poin dasar dihitung dari laporan harian lewat RPC
 * game_base_points, hadiah yang sudah diambil dari game_claims. Tidak ada tulisan saat halaman dibuka.
 * Sebelum SQL 082 dijalankan: ready = false dan tampilan game tahap 2 disembunyikan.
 */
export const getGame = cache(async (): Promise<GameState> => {
  const day = todayJakarta();
  const [cons, startLimit, me] = await Promise.all([getConsistency(), getLimit("start_screen"), isDemoMode ? Promise.resolve(null) : getMe()]);
  const feed = cons.feed ?? { rencana: false, kebiasaan: false, syukur: false, uang: false };
  const uid = me?.user?.id ?? "demo";
  const startAllowed = startLimit !== 0;
  const base = (claimed: Set<string>, points: number, ready: boolean, startOn: boolean): GameState => {
    const missions = missionsOf(day).map((key) => ({ key, done: missionDone(key, feed), claimed: claimed.has(`misi_${key}`) }));
    return {
      ready,
      points,
      level: levelOf(points),
      missions,
      chestClaimed: claimed.has("peti"),
      startScreen: startAllowed && startOn,
      startAllowed,
      giftClaimed: claimed.has("pagi"),
      gift: morningGift(uid, day),
      day,
    };
  };

  if (isDemoMode) {
    // Contoh tampilan: poin dari 90 hari data demo.
    const pts = cons.streak * (POINT_REPORT * 2) + cons.weeksConsistent * POINT_FULL_DAY;
    return base(new Set(), pts, true, true);
  }
  if (!me?.user) return base(new Set(), 0, false, false);

  const supabase = await createClient();
  const [rpc, claims, prof] = await Promise.all([
    supabase.rpc("game_base_points"),
    supabase.from("game_claims").select("kind").eq("user_id", me.user.id).eq("day", day),
    supabase.from("profiles").select("start_screen").eq("id", me.user.id).maybeSingle(),
  ]);
  if (rpc.error || claims.error) return base(new Set(), 0, false, false);
  const r = (rpc.data ?? {}) as { reports?: number; full_days?: number; claimed?: number };
  const points = Number(r.reports ?? 0) * POINT_REPORT + Number(r.full_days ?? 0) * POINT_FULL_DAY + Number(r.claimed ?? 0);
  const claimed = new Set(((claims.data ?? []) as { kind: string }[]).map((c) => c.kind));
  const startOn = prof.error ? true : prof.data?.start_screen !== false;
  return base(claimed, points, true, startOn);
});

/** Ringan, untuk Profil: boleh pakai Layar Mulai Hari (Plus)? nyala? kolomnya sudah ada (SQL 082)? */
export const getStartScreen = cache(async (): Promise<{ allowed: boolean; on: boolean; ready: boolean }> => {
  const limit = await getLimit("start_screen");
  const allowed = limit !== 0;
  if (isDemoMode) return { allowed, on: true, ready: false };
  const me = await getMe();
  if (!me.user) return { allowed, on: true, ready: false };
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("start_screen").eq("id", me.user.id).maybeSingle();
  return { allowed, on: error ? true : data?.start_screen !== false, ready: !error };
});
