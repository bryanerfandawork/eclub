import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Kode undangan dari cookie tujuan "/gabung/<kode>" (diset saat membuka link undangan). */
export function inviteCodeFrom(next?: string | null): string | null {
  const m = next?.match(/^\/gabung\/([a-z0-9]{6,20})(?:\?|$)/);
  return m ? m[1] : null;
}

/**
 * Akun yang daftar dari link undangan aktivitas langsung menjadi anggota, tanpa perlu
 * menekan "Terima undangan" lagi. Kode disimpan di data akun saat mendaftar, jadi tetap jalan
 * walau tautan konfirmasi email dibuka di browser lain (tanpa cookie). Setelah berhasil, kode dihapus.
 */
export async function autoJoinInvite(supabase: Client): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const code = data.user?.user_metadata?.invite_code;
  if (typeof code !== "string" || !/^[a-z0-9]{6,20}$/.test(code)) return null;
  const { data: ws, error } = await supabase.rpc("ws_join", { p_code: code });
  if (error || !ws) return null;
  await supabase.auth.updateUser({ data: { invite_code: null } });
  return ws as string;
}
