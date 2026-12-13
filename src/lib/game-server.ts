import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getLimit, getSettings } from "./plans";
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

export type BirthdayGift = {
  code: string | null;
  validUntil: string;
  /** Diskon tambahan ulang tahun (%), di atas diskon kupon. */
  extra: number;
  coupon: number;
  plus: { list: number; after: number };
  pro: { list: number; after: number };
};

/** Hari dalam masa hadiah ulang tahun (sejak hari ulang tahun, N hari)? Dihitung di sini dulu supaya RPC hanya dipanggil saat perlu. */
function inBirthdayWindow(birth: string | null | undefined, today: string, days: number) {
  if (!birth) return false;
  const md = birth.slice(5, 10);
  const y = Number(today.slice(0, 4));
  for (const yr of [y, y - 1]) {
    const d = md === "02-29" && !(yr % 4 === 0 && (yr % 100 !== 0 || yr % 400 === 0)) ? `${yr}-02-28` : `${yr}-${md}`;
    const diff = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000);
    if (diff >= 0 && diff < days) return true;
  }
  return false;
}

/**
 * Hadiah ulang tahun (SQL 083): kode pribadi ULTAH-xxxxxx untuk Plus / Pro AI tahunan, diskon tambahan di atas kupon.
 * null = bukan masa ulang tahun. Kode null = SQL 083 belum dijalankan (kartu tetap tampil tanpa kode).
 */
export const getBirthday = cache(async (): Promise<BirthdayGift | null> => {
  if (isDemoMode) return null;
  const [me, settings] = await Promise.all([getMe(), getSettings()]);
  if (!me.user) return null;
  const days = Math.min(14, Math.max(1, Number(settings.birthday_days ?? 3) || 3));
  const today = todayJakarta();
  if (!inBirthdayWindow(me.row?.birth_date, today, days)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("birthday_code_for", { p_user: me.user.id });
  const r = (error ? null : data) as { code?: string; valid_until?: string } | null;
  const coupon = Math.min(90, Math.max(0, Number(settings.coupon_discount ?? 50)));
  const extra = Math.min(90, Math.max(0, Number(settings.birthday_discount ?? 40)));
  const after = (list: number) => Math.round((list * (100 - coupon) * (100 - extra)) / 10000 / 1000) * 1000;
  const plusList = Number(settings.plus_price_yearly) || 0;
  const proList = Number(settings.pro_price_yearly) || 0;
  const birthDay = me.row?.birth_date ?? today;
  // Batas berlaku: dari RPC; sebelum SQL 083 dijalankan, perkiraan dari tanggal lahir.
  const fallbackEnd = (() => {
    const y = Number(today.slice(0, 4));
    let start = `${y}-${birthDay.slice(5, 10)}`;
    if (start > today) start = `${y - 1}-${birthDay.slice(5, 10)}`;
    return new Date(Date.parse(`${start}T00:00:00+07:00`) + days * 86_400_000).toISOString();
  })();
  return {
    code: r?.code ?? null,
    validUntil: r?.valid_until ?? fallbackEnd,
    extra,
    coupon,
    plus: { list: plusList, after: after(plusList) },
    pro: { list: proList, after: after(proList) },
  };
});
