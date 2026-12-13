import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getLimit } from "./plans";
import { basicColors, parseAvatar, type AvatarConfig, type Gender } from "./avatar";

export type AvatarState = {
  /** false = SQL 081 belum dijalankan (avatar tetap tampil dengan bawaan, tapi tidak bisa disimpan). */
  ready: boolean;
  gender: Gender | null;
  avatar: AvatarConfig;
  /** Plus/Pro/Trial/admin: warna avatar & seluruh peta terbuka (fitur paket avatar_game). */
  full: boolean;
};

/** Dibaca terpisah dari getMe supaya aplikasi tetap jalan sebelum SQL 081 dijalankan. */
export const getAvatarState = cache(async (): Promise<AvatarState> => {
  const limit = await getLimit("avatar_game");
  const full = limit !== 0;
  if (isDemoMode) return { ready: false, gender: null, avatar: parseAvatar({}, null), full };
  const { user } = await getMe();
  if (!user) return { ready: false, gender: null, avatar: parseAvatar({}, null), full };
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("gender, avatar").eq("id", user.id).maybeSingle();
  if (error) return { ready: false, gender: null, avatar: parseAvatar({}, null), full };
  const gender = data?.gender === "L" || data?.gender === "P" ? (data.gender as Gender) : null;
  const a = parseAvatar(data?.avatar, gender);
  return { ready: true, gender, avatar: full ? a : basicColors(a), full };
});
