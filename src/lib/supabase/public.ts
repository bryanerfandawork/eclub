import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";

/**
 * Klien tanpa sesi (sebagai tamu), hanya untuk data yang memang terbuka untuk umum: pengaturan, daftar fitur paket,
 * testimoni dan toko yang tampil, acara. Karena tidak membaca cookie, halaman depan bisa disimpan di CDN (28 Des 2026).
 * Data milik anggota HARUS memakai createClient() di server.ts.
 */
export const createPublicClient = () => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
