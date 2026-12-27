import "server-only";
import { cache } from "react";
import { createClient } from "./supabase/server";

export type Me = {
  user: { id: string; email: string; full_name: string | null; created_at: string | null; /** Tombol fitur pilihan member di Hari ini (belum disaring, lihat lib/today-menu.ts). */ today_menu?: unknown } | null;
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
};

/** Satu kali cek login + satu kali baca profil per permintaan (dipakai layout, getProfile, getAccount). */
export const getMe = cache(async (): Promise<Me> => {
  const supabase = await createClient();
  // Kecepatan: token login diperiksa langsung (getClaims), tidak perlu bertanya ke server login setiap halaman.
  const { data: claimData } = await supabase.auth.getClaims();
  const c = claimData?.claims;
  if (!c?.sub) return { user: null, row: null };
  const { data } = await supabase
    .from("profiles")
    .select("full_name, segment, success_definition, role, plan, plan_expires_at, whatsapp, birth_date, regency, created_at")
    .eq("id", c.sub)
    .maybeSingle();
  const { created_at, ...row } = (data ?? {}) as NonNullable<Me["row"]> & { created_at?: string | null };
  const meta = (c.user_metadata ?? {}) as { full_name?: string; today_menu?: unknown };
  return { user: { id: c.sub, email: (c.email as string | undefined) ?? "", full_name: meta.full_name ?? null, created_at: created_at ?? null, today_menu: meta.today_menu }, row: data ? (row as Me["row"]) : null };
});
