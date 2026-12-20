import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getLimit, getSettings } from "./plans";
import { getConsistency, getDream, getDreams } from "./data";
import { growthOf, type Growth } from "./growth";
import { todayJakarta } from "./format";
import { SHOP_ITEMS, itemOf, parseAvatar, type AvatarConfig } from "./avatar";
import { seasonOf, type SeasonInfo, type SeasonProgress } from "./season";
import { parseYearChallenge, yearPlan, yearView, type PlanItem, type YearChallenge, type YearView } from "./year-challenge";
import { POINT_FULL_DAY, POINT_FULL_DAY_OLD, POINT_REPORT, POINT_REPORT_OLD, levelOf, missionDone, missionsOf, morningGift, type GameState } from "./game";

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
  const base = (claimed: Set<string>, points: number, ready: boolean, startOn: boolean, reports = 0, fullDays = 0): GameState => {
    const missions = missionsOf(day).map((key) => ({ key, done: missionDone(key, feed), claimed: claimed.has(`misi_${key}`) }));
    return {
      ready,
      points,
      reports,
      fullDays,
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
    return base(new Set(), pts, true, true, cons.streak * 2, cons.weeksConsistent);
  }
  if (!me?.user) return base(new Set(), 0, false, false);

  const supabase = await createClient();
  const [rpc, claims, prof] = await Promise.all([
    supabase.rpc("game_base_points"),
    supabase.from("game_claims").select("kind").eq("user_id", me.user.id).eq("day", day),
    supabase.from("profiles").select("start_screen").eq("id", me.user.id).maybeSingle(),
  ]);
  if (rpc.error || claims.error) return base(new Set(), 0, false, false);
  const r = (rpc.data ?? {}) as { reports?: number; full_days?: number; claimed?: number; base?: number };
  // SQL 101: "base" = poin laporan berbobot (tarif lama sebelum 21 Des 2026, tarif baru sesudahnya).
  const basePts = r.base !== undefined ? Number(r.base) : Number(r.reports ?? 0) * POINT_REPORT_OLD + Number(r.full_days ?? 0) * POINT_FULL_DAY_OLD;
  const points = basePts + Number(r.claimed ?? 0);
  const claimed = new Set(((claims.data ?? []) as { kind: string }[]).map((c) => c.kind));
  const startOn = prof.error ? true : prof.data?.start_screen !== false;
  return base(claimed, points, true, startOn, Number(r.reports ?? 0), Number(r.full_days ?? 0));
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

export type GiftIn = { id: string; item: string; from: string; note: string | null; created_at: string };
export type GiftOut = { id: string; item: string; to: string; created_at: string };

export type AvatarShop = {
  /** false = SQL 085 belum dijalankan: toko hanya bisa dilihat & dicoba. */
  ready: boolean;
  /** SQL 088: koleksi (edisi, hadiah) aktif. */
  collect: boolean;
  canBuy: boolean;
  owned: string[];
  editions: Record<string, number>;
  prices: Record<string, number>;
  /** Edisi terbatas: berapa yang sudah terjual. */
  sold: Record<string, number>;
  earned: number;
  spent: number;
  balance: number;
  giftsIn: GiftIn[];
  giftsOut: GiftOut[];
  /** Set album yang bonusnya sudah diambil. */
  setsClaimed: string[];
  /** SQL 089: Tukar Koleksi (dulu Pasar) aktif (poin hasil jual & hadiah Musim ikut dihitung di saldo). */
  market: boolean;
  /** Barang milik sendiri yang sedang dipasang di Pasar. */
  listed: string[];
};

type ItemRow = { item_key: string; price: number; edition?: number | null; active?: boolean };

/** Barang milik sendiri. Sebelum SQL 088 kolom active/edition belum ada: baca tanpa kolom itu. */
async function myItems(supabase: Awaited<ReturnType<typeof createClient>>, uid: string): Promise<{ rows: ItemRow[]; collect: boolean } | null> {
  const full = await supabase.from("avatar_items").select("item_key, price, edition, active").eq("user_id", uid);
  if (!full.error) return { rows: (full.data ?? []) as ItemRow[], collect: true };
  const basic = await supabase.from("avatar_items").select("item_key, price").eq("user_id", uid);
  if (basic.error) return null;
  return { rows: (basic.data ?? []) as ItemRow[], collect: false };
}

/** Toko Avatar (SQL 085/088): barang milik, harga resmi, saldo poin = terkumpul - terpakai, hadiah. */
export const getAvatarShop = cache(async (): Promise<AvatarShop> => {
  const [game, limit] = await Promise.all([getGame(), getLimit("avatar_shop")]);
  const canBuy = limit !== 0;
  const fallback = Object.fromEntries(SHOP_ITEMS.map((i) => [i.key, i.price]));
  const empty: AvatarShop = { ready: false, collect: false, canBuy, owned: [], editions: {}, prices: fallback, sold: {}, earned: game.points, spent: 0, balance: game.points, giftsIn: [], giftsOut: [], setsClaimed: [], market: false, listed: [] };
  if (isDemoMode) return { ...empty, owned: ["peci", "buku", "tas"], editions: {}, spent: 240, balance: Math.max(0, game.points - 240), sold: { bintang_perdana: 128 }, market: true, listed: ["tas"] };
  const me = await getMe();
  if (!me.user || !game.ready) return empty;
  const supabase = await createClient();
  const [cat, items, gin, gout, sup, sets, moves, mine] = await Promise.all([
    supabase.from("avatar_catalog").select("key, price").eq("active", true),
    myItems(supabase, me.user.id),
    supabase.from("avatar_gifts").select("id, item_key, from_user, note, created_at").eq("to_user", me.user.id).eq("status", "pending").order("created_at", { ascending: false }).limit(20),
    supabase.from("avatar_gifts").select("id, item_key, to_user, created_at").eq("from_user", me.user.id).eq("status", "pending").limit(20),
    supabase.rpc("avatar_supply"),
    supabase.from("game_claims").select("kind").eq("user_id", me.user.id).like("kind", "set_%"),
    supabase.from("point_moves").select("delta").eq("user_id", me.user.id),
    supabase.from("avatar_market").select("item_key").eq("seller", me.user.id).eq("status", "open"),
  ]);
  if (cat.error || !items) return empty;
  const prices = { ...fallback, ...Object.fromEntries(((cat.data ?? []) as { key: string; price: number }[]).map((c) => [c.key, c.price])) };
  const rows = items.rows;
  const spent = rows.reduce((s, r) => s + Number(r.price), 0);
  const active = rows.filter((r) => r.active !== false);
  const moved = moves.error ? 0 : ((moves.data ?? []) as { delta: number }[]).reduce((t, r) => t + Number(r.delta), 0);
  // Nama pengirim/penerima: nama depan saja.
  const ids = [...new Set([...((gin.data ?? []) as { from_user: string }[]).map((g) => g.from_user), ...((gout.data ?? []) as { to_user: string }[]).map((g) => g.to_user)])];
  const names: Record<string, string> = {};
  if (ids.length) {
    const { data } = await supabase.from("profiles").select("id, full_name, username").in("id", ids);
    for (const p of (data ?? []) as { id: string; full_name: string | null; username: string | null }[]) names[p.id] = (p.full_name || "").split(" ")[0] || p.username || "Teman";
  }
  return {
    ready: true,
    collect: items.collect,
    canBuy,
    owned: active.map((r) => r.item_key),
    editions: Object.fromEntries(active.filter((r) => r.edition).map((r) => [r.item_key, Number(r.edition)])),
    prices,
    sold: sup.error ? {} : Object.fromEntries(((sup.data ?? []) as { key: string; sold: number }[]).map((r) => [r.key, r.sold])),
    earned: game.points,
    spent,
    balance: Math.max(0, game.points - spent + moved),
    market: !moves.error,
    listed: mine.error ? [] : ((mine.data ?? []) as { item_key: string }[]).map((r) => r.item_key),
    giftsIn: gin.error ? [] : ((gin.data ?? []) as { id: string; item_key: string; from_user: string; note: string | null; created_at: string }[]).map((g) => ({ id: g.id, item: g.item_key, from: names[g.from_user] ?? "Teman", note: g.note, created_at: g.created_at })),
    giftsOut: gout.error ? [] : ((gout.data ?? []) as { id: string; item_key: string; to_user: string; created_at: string }[]).map((g) => ({ id: g.id, item: g.item_key, to: names[g.to_user] ?? "Teman", created_at: g.created_at })),
    setsClaimed: sets.error ? [] : ((sets.data ?? []) as { kind: string }[]).map((r) => r.kind.slice(4)),
  };
});

export type BoardRow = { rank: number; name: string; avatar: AvatarConfig; points: number; me: boolean };

/** Papan Juara mingguan (SQL 086): hanya member yang memilih ikut. */
export async function getLeaderboard(): Promise<{ ready: boolean; joined: boolean; rows: BoardRow[] }> {
  if (isDemoMode) {
    const names = ["Nisa A.", "Budi S.", "Rina K.", "Sahabat", "Dewi P."];
    const pts = [410, 365, 320, 280, 240];
    return { ready: true, joined: true, rows: names.map((name, i) => ({ rank: i + 1, name, avatar: parseAvatar({}, i % 2 ? "L" : "P"), points: pts[i], me: name === "Sahabat" })) };
  }
  const me = await getMe();
  if (!me.user) return { ready: false, joined: false, rows: [] };
  const supabase = await createClient();
  const [prof, board] = await Promise.all([supabase.from("profiles").select("leaderboard").eq("id", me.user.id).maybeSingle(), supabase.rpc("leaderboard_week")]);
  if (prof.error || board.error) return { ready: false, joined: false, rows: [] };
  const rows = ((board.data ?? []) as { rank: number; name: string; avatar: unknown; points: number; me: boolean }[]).map((r) => ({ ...r, avatar: parseAvatar(r.avatar, null) }));
  return { ready: true, joined: !!prof.data?.leaderboard, rows };
}

/**
 * Tahap tumbuh Teman Tumbuh: GIZI sejak avatar lahir (laporan harian nyata, SQL 101 growth_score) + capaian mimpi.
 * Akun yang lama tidak dibuka tidak tiba-tiba membesar (Ridha, 20 Des 2026). Hanya membaca.
 */
export const getGrowth = cache(async (): Promise<Growth> => {
  const [game, dreams] = await Promise.all([getGame(), getDreams()]);
  let steps = 0;
  let score = Math.round(game.points / 20);
  if (isDemoMode) steps = 4;
  else {
    const supabase = await createClient();
    const me = await getMe();
    const [{ count }, prof] = await Promise.all([
      supabase.from("dream_actions").select("id", { count: "exact", head: true }).eq("done", true),
      me?.user ? supabase.from("profiles").select("avatar").eq("id", me.user.id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    steps = count ?? 0;
    const born = parseAvatar(prof.data?.avatar, null).born_at;
    if (!born) score = 0;
    else {
      const since = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(born));
      const g = await supabase.rpc("growth_score", { p_since: since });
      // Sebelum SQL 101: perkiraan dari poin (perilaku lama).
      if (!g.error) score = Number(g.data ?? 0);
    }
  }
  const fundPct = dreams.reduce((m, d) => (d.target_amount ? Math.max(m, Math.round((Number(d.saved_amount) / Number(d.target_amount)) * 100)) : m), 0);
  const achieved = dreams.filter((d) => d.status === "achieved").length;
  return growthOf({ points: score, steps, fundPct, achieved });
});

export type MarketRow = { id: string; item: string; price: number; seller: string; mine: boolean; created_at: string };

/** Tukar Koleksi antar member (SQL 089, teks SQL 092): barang koleksi yang sedang dijual. Lihat = semua, jual/beli = Plus. */
export async function getMarket(): Promise<{ ready: boolean; rows: MarketRow[]; sold: { item: string; price: number; sold_at: string }[] }> {
  if (isDemoMode)
    return {
      ready: true,
      rows: [
        { id: "d1", item: "mahkota", price: 420, seller: "Rina", mine: false, created_at: new Date().toISOString() },
        { id: "d2", item: "bunga_mawar", price: 180, seller: "Andi", mine: false, created_at: new Date().toISOString() },
        { id: "d3", item: "tas", price: 90, seller: "Sahabat", mine: true, created_at: new Date().toISOString() },
      ],
      sold: [{ item: "buku", price: 70, sold_at: new Date().toISOString() }],
    };
  const me = await getMe();
  if (!me.user) return { ready: false, rows: [], sold: [] };
  const supabase = await createClient();
  const [open, sold] = await Promise.all([
    supabase.from("avatar_market").select("id, item_key, price, seller, created_at").eq("status", "open").order("created_at", { ascending: false }).limit(60),
    supabase.from("avatar_market").select("item_key, price, sold_at").eq("seller", me.user.id).eq("status", "sold").order("sold_at", { ascending: false }).limit(10),
  ]);
  if (open.error) return { ready: false, rows: [], sold: [] };
  const list = ((open.data ?? []) as { id: string; item_key: string; price: number; seller: string; created_at: string }[]).filter((r) => itemOf(r.item_key));
  const ids = [...new Set(list.map((r) => r.seller))];
  const names: Record<string, string> = {};
  if (ids.length) {
    const { data } = await supabase.from("profiles").select("id, full_name, username").in("id", ids);
    for (const p of (data ?? []) as { id: string; full_name: string | null; username: string | null }[]) names[p.id] = (p.full_name || "").split(" ")[0] || p.username || "Teman";
  }
  return {
    ready: true,
    rows: list.map((r) => ({ id: r.id, item: r.item_key, price: r.price, seller: names[r.seller] ?? "Teman", mine: r.seller === me.user!.id, created_at: r.created_at })),
    sold: sold.error ? [] : ((sold.data ?? []) as { item_key: string; price: number; sold_at: string }[]).map((r) => ({ item: r.item_key, price: r.price, sold_at: r.sold_at })),
  };
}

/** Musim berjalan + progres (SQL 089). ready=false sebelum SQL dijalankan. */
export const getSeason = cache(async (): Promise<{ ready: boolean; info: SeasonInfo; p: SeasonProgress }> => {
  const info = seasonOf(todayJakarta());
  const zero: SeasonProgress = { active: 0, full: 0, chests: 0, free: false, gold: false };
  if (isDemoMode) return { ready: true, info, p: { active: 38, full: 11, chests: 16, free: false, gold: false } };
  const me = await getMe();
  if (!me.user) return { ready: false, info, p: zero };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("season_progress", { p_key: info.key });
  if (error || !data) return { ready: false, info, p: zero };
  const d = data as Record<string, unknown>;
  return { ready: true, info, p: { active: Number(d.active ?? 0), full: Number(d.full ?? 0), chests: Number(d.chests ?? 0), free: !!d.free, gold: !!d.gold } };
});

export type YearAi = { ringkasan: string; langkah: { judul: string; kapan: string; alasan: string }[]; at: string };
export type YearState = {
  ready: boolean;
  c: YearChallenge | null;
  view: YearView | null;
  dream: { id: string; title: string; pct: number; achieved: boolean } | null;
  /** "Yang perlu dilakukan" berbasis aturan (gratis). */
  plan: PlanItem[];
  /** Saran Pro AI yang sudah dibuat untuk tantangan ini (bila ada). */
  ai: YearAi | null;
};

/** Kunci simpanan saran AI per tantangan. */
export const yearAiKey = (c: YearChallenge) => `${c.start}_${c.dream_id}`.slice(0, 60);

/** Tantangan Tahunan (SQL 089, gratis): 1/3/5 tahun untuk satu mimpi + yang perlu dilakukan. */
export const getYearChallenge = cache(async (): Promise<YearState> => {
  const dreams = await getDreams();
  const none: YearState = { ready: false, c: null, view: null, dream: null, plan: [], ai: null };
  const pick = async (c: YearChallenge | null, ai: YearAi | null = null): Promise<YearState> => {
    if (!c) return { ...none, ready: true };
    const d = dreams.find((x) => x.id === c.dream_id);
    const pct = d ? (d.status === "achieved" ? 100 : d.target_amount ? Math.min(100, Math.round((Number(d.saved_amount) / Number(d.target_amount)) * 100)) : 0) : 0;
    const view = yearView(c, todayJakarta());
    const full = d ? await getDream(d.id) : null;
    const acts = full?.actions ?? [];
    const open = acts.filter((x) => !x.done);
    const plan = yearPlan(
      view,
      d ? { id: d.id, title: d.title, target: d.target_amount ? Number(d.target_amount) : null, saved: Number(d.saved_amount), achieved: d.status === "achieved" } : null,
      { open: open.length, done: acts.length - open.length, next: open[0]?.title ?? null },
    );
    return { ready: true, c, view, dream: d ? { id: d.id, title: d.title, pct, achieved: d.status === "achieved" } : null, plan, ai };
  };
  if (isDemoMode) return dreams[0] ? pick({ years: 3, dream_id: dreams[0].id, start: "2026-06-01" }) : pick(null);
  const me = await getMe();
  if (!me.user) return none;
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("year_challenge").eq("id", me.user.id).maybeSingle();
  if (error) return none;
  const c = parseYearChallenge(data?.year_challenge);
  let ai: YearAi | null = null;
  if (c) {
    const n = await supabase.from("ai_notes").select("content, created_at").eq("kind", "tantangan").eq("period", yearAiKey(c)).maybeSingle();
    if (!n.error && n.data) ai = { ...(n.data.content as Omit<YearAi, "at">), at: n.data.created_at as string };
  }
  return pick(c, ai);
});
