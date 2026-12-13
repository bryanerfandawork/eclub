import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getLimit } from "./plans";
import { keysOf, parseAvatar, type AvatarConfig, type Gender } from "./avatar";
import { getGrowth } from "./game-server";

export type AvatarState = {
  /** false = SQL 081 belum dijalankan (avatar tetap tampil dengan bawaan, tapi tidak bisa disimpan). */
  ready: boolean;
  gender: Gender | null;
  avatar: AvatarConfig;
  /** Plus/Pro/Trial/admin: seluruh Peta Perjalanan terbuka (fitur paket avatar_game). */
  full: boolean;
  /** Kunci gaya & barang yang sudah dimiliki (avatar_items, SQL 085/087). */
  owned: string[];
  /** Kunci gaya yang sedang tersimpan: tetap boleh dipakai walau belum dibeli (member lama). */
  savedKeys: string[];
};

/** Dibaca terpisah dari getMe supaya aplikasi tetap jalan sebelum SQL 081 dijalankan. */
export const getAvatarState = cache(async (): Promise<AvatarState> => {
  const limit = await getLimit("avatar_game");
  const full = limit !== 0;
  const empty = (a: AvatarConfig, ready = false, gender: Gender | null = null): AvatarState => ({ ready, gender, avatar: a, full, owned: [], savedKeys: [...keysOf(a)] });
  if (isDemoMode) return { ...empty({ ...parseAvatar({}, null), stage: (await getGrowth()).stage }), owned: ["style_hijab", "skin_2"] };
  const { user } = await getMe();
  if (!user) return empty(parseAvatar({}, null));
  const supabase = await createClient();
  const [p, items, g] = await Promise.all([supabase.from("profiles").select("gender, avatar").eq("id", user.id).maybeSingle(), supabase.from("avatar_items").select("item_key").eq("user_id", user.id), getGrowth()]);
  if (p.error) return empty(parseAvatar({}, null));
  const gender = p.data?.gender === "L" || p.data?.gender === "P" ? (p.data.gender as Gender) : null;
  const a = { ...parseAvatar(p.data?.avatar, gender), stage: g.stage };
  return { ...empty(a, true, gender), owned: items.error ? [] : ((items.data ?? []) as { item_key: string }[]).map((r) => r.item_key) };
});
