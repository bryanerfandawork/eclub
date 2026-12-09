import "server-only";
import { cookies } from "next/headers";
import { createAdminClient } from "./supabase/admin";
import { UTM_FIRST, UTM_LAST, acqPayload, parseUtmCookie } from "./acquisition";

/**
 * Catat asal pendaftar dari cookie UTM (dibaca di server, jadi tetap ada setelah login Google).
 * Tidak pernah melempar error: pendaftaran tidak boleh gagal karena ini. Butuh SQL 060.
 */
export async function recordAcquisition(userId: string, heardFrom?: string | null) {
  try {
    const admin = createAdminClient();
    if (!admin) return;
    const jar = await cookies();
    const p = acqPayload(parseUtmCookie(jar.get(UTM_FIRST)?.value), parseUtmCookie(jar.get(UTM_LAST)?.value), heardFrom);
    await admin.rpc("acq_record", { p_user: userId, p });
  } catch (e) {
    console.error("recordAcquisition", e);
  }
}
