import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";

/**
 * Satu klien per permintaan halaman (28 Des 2026). Dulu tiap data membuat klien baru dan membaca ulang sesi login
 * dari cookie, sampai 90 kali per halaman. Di server action dan route handler tetap dibuat baru setiap dipanggil.
 */
export const createClient = cache(async () => {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Dipanggil dari Server Component: middleware yang memperbarui sesi.
        }
      },
    },
  });
});
