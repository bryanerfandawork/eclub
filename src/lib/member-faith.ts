import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isFaith, type Faith } from "./ikhtiar";

export type MemberFaith = { faith: Faith | null; share: boolean | null };

/**
 * Agama per member untuk data member & Blasting. Hanya dipanggil di server, khusus Super Admin.
 * Agama hanya terisi bila membernya mengizinkan (SQL 142). "Belum memilih" tidak pernah dianggap Islam,
 * walau tampilan awal Ikhtiar Langit memakai bacaan Islam. null = SQL 142 belum dijalankan.
 */
export async function memberFaiths(admin: SupabaseClient): Promise<Map<string, MemberFaith> | null> {
  const out = new Map<string, MemberFaith>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("ikhtiar_prefs").select("user_id, faith, faith_share").order("user_id").range(from, from + 999);
    if (error) return null;
    for (const r of data ?? []) {
      const share = r.faith_share as boolean | null;
      // Baris tanpa pilihan (misalnya hanya menyalakan pengingat sholat) tetap dihitung "belum memilih".
      if (isFaith(r.faith)) out.set(r.user_id as string, { faith: share ? r.faith : null, share });
      else if (share === false) out.set(r.user_id as string, { faith: null, share });
    }
    if ((data ?? []).length < 1000) return out;
  }
}

/** Teks di kolom unduhan. */
export const faithCell = (m: MemberFaith | undefined, label: Record<Faith, string>) => (!m ? "Belum memilih" : m.faith ? label[m.faith] : m.share === false ? "Tidak mengizinkan" : "Belum memberi izin");
