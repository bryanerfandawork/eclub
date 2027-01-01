import "server-only";
import { cache } from "react";
import { createClient } from "./supabase/server";

export type Me = {
  user: { id: string; email: string; full_name: string | null; created_at: string | null; /** Tombol fitur pilihan member di Hari ini (belum disaring, lihat lib/today-menu.ts). */ today_menu?: unknown; /** Kartu geser pilihan member (belum disaring, lihat lib/today-cards.ts). */ today_cards?: unknown } | null;
  row: {
    full_name: string | null;
    segment: string | null;
    success_definition: string | null;
    role: string | null;
    plan: string | null;
    plan_expires_at: string | null;
    whatsapp: string | null;
    birth_date: string | null;
    regency: string | null;
  } | null;
  /** Kolom profil tambahan, ikut dibaca dalam permintaan yang sama. null = belum lengkap di database, pembacanya memakai cara lama. */
  ext: ProfileExt | null;
};

/** Dulu tiap fitur membaca baris profil yang sama sendiri-sendiri (8 permintaan per halaman). Sekarang cukup satu. */
export type ProfileExt = {
  pro_until: string | null;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  username: string | null;
  signup_source: string | null;
  start_screen: boolean | null;
  gender: string | null;
  avatar: unknown;
};

const BASE = "full_name, segment, success_definition, role, plan, plan_expires_at, whatsapp, birth_date, regency, created_at";
const EXT = "pro_until, trial_started_at, trial_ends_at, username, signup_source, start_screen, gender, avatar";

/** Satu kali cek login + satu kali baca profil per permintaan (dipakai layout, getProfile, getAccount). */
export const getMe = cache(async (): Promise<Me> => {
  const supabase = await createClient();
  // Kecepatan: token login diperiksa langsung (getClaims), tidak perlu bertanya ke server login setiap halaman.
  const { data: claimData } = await supabase.auth.getClaims();
  const c = claimData?.claims;
  if (!c?.sub) return { user: null, row: null, ext: null };
  const read = (cols: string) => supabase.from("profiles").select(cols).eq("id", c.sub).maybeSingle();
  let res = await read(`${BASE}, ${EXT}`);
  // Ada kolom yang belum dibuat (SQL belum dijalankan): baca yang dasar saja supaya aplikasi tetap jalan.
  const full = !res.error;
  if (!full) res = await read(BASE);
  const data = res.data as unknown as (NonNullable<Me["row"]> & ProfileExt & { created_at: string | null }) | null;
  const { created_at, pro_until, trial_started_at, trial_ends_at, username, signup_source, start_screen, gender, avatar, ...row } = data ?? ({} as NonNullable<typeof data>);
  const meta = (c.user_metadata ?? {}) as { full_name?: string; today_menu?: unknown; today_cards?: unknown };
  return { user: { id: c.sub, email: (c.email as string | undefined) ?? "", full_name: meta.full_name ?? null, created_at: created_at ?? null, today_menu: meta.today_menu, today_cards: meta.today_cards }, row: data ? row : null, ext: full && data ? { pro_until, trial_started_at, trial_ends_at, username, signup_source, start_screen, gender, avatar } : null };
});
