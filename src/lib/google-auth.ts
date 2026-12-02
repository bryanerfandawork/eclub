import { SUPABASE_ANON_KEY, SUPABASE_URL, isDemoMode } from "@/lib/supabase/config";

/**
 * Apakah "Masuk dengan Google" sudah diaktifkan di Supabase (Authentication › Providers › Google)?
 * Dibaca dari pengaturan publik Supabase dan disimpan 5 menit, jadi tombol Google
 * otomatis muncul setelah admin mengaktifkannya, tanpa perlu ubah kode.
 */
export async function googleLoginEnabled(): Promise<boolean> {
  if (isDemoMode) return false;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_ANON_KEY },
      next: { revalidate: 300 },
    });
    if (!r.ok) return false;
    const j = (await r.json()) as { external?: Record<string, boolean> };
    return !!j.external?.google;
  } catch {
    return false;
  }
}
