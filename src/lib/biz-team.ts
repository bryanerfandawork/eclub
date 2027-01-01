import "server-only";
import { createClient } from "./supabase/server";

/** Anggota tim bisnis: semua anggota Aktivitas yang terhubung + operator + yang diberi tugas (SQL 134). */
export type TeamPerson = {
  user_id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  tier: "free" | "plus" | "pro";
  ws_ids: string[];
  ws_names: string[];
  roles: string[];
  crew: boolean;
  open_tasks: number;
};

export const TIER_LABEL: Record<string, string> = { free: "Gratis", plus: "Plus", pro: "Pro AI" };
export const ROLE_LABEL: Record<string, string> = { kasir: "Kasir", stok: "Stok", laporan: "Laporan", gaji: "Gaji", acc: "Atasan", produk: "Produk" };

/** null = SQL 134 belum dijalankan. */
export async function getTeamPeople(shopId: string): Promise<TeamPerson[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_team_people", { p_shop: shopId });
  if (error) return null;
  return (data ?? []) as TeamPerson[];
}

/** Akun gratis yang sudah memakai kuota (operator atau diberi tugas dari bisnis). */
export const usesSlot = (p: TeamPerson) => p.tier === "free" && (p.roles.length > 0 || p.crew);
