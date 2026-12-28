import "server-only";
import { createHash, randomInt } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getMe } from "./me";
import { createAdminClient } from "./supabase/admin";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { sendWa, waConfigured } from "./whatsapp";

/** Kode 4 angka untuk memastikan nomor WhatsApp benar milik anggota (SQL 152). */
const sidik = (uid: string, code: string) => createHash("sha256").update(`eclub-wa:${uid}:${code}`).digest("hex");

export type CodeResult = "sent" | "wait" | "limit" | "failed" | "off";

/** Kirim kode baru. "off" = WhatsApp atau SQL 152 belum aktif: jangan minta kode. */
export async function sendWaCode(uid: string, wa: string): Promise<CodeResult> {
  const admin = createAdminClient();
  if (!admin || !waConfigured()) return "off";
  const code = String(randomInt(0, 10_000)).padStart(4, "0");
  const { data, error } = await admin.rpc("wa_code_new", { p_user: uid, p_wa: wa, p_hash: sidik(uid, code) });
  if (error) return "off";
  if (data === "tunggu") return "wait";
  if (data !== "ok") return "limit";
  const ok = await sendWa(wa, `Kode EClub Anda: *${code}*\n\nMasukkan 4 angka ini di aplikasi EClub. Berlaku 10 menit.\n\nMerasa tidak mendaftar di EClub? Abaikan pesan ini.`, { unverified: true });
  return ok ? "sent" : "failed";
}

export async function checkWaCode(uid: string, code: string): Promise<"ok" | "salah" | "habis"> {
  const admin = createAdminClient();
  if (!admin) return "habis";
  const { data, error } = await admin.rpc("wa_code_check", { p_user: uid, p_hash: sidik(uid, code) });
  return error ? "habis" : data === "ok" || data === "salah" ? data : "habis";
}

/** Nomor tersimpan tetapi belum dicek. Sebelum SQL 152 atau tanpa WhatsApp: null (jangan tampilkan apa pun). */
export async function unverifiedWa(supabase: SupabaseClient, uid: string): Promise<string | null> {
  if (!waConfigured()) return null;
  const { data, error } = await supabase.from("profiles").select("whatsapp, wa_verified_at").eq("id", uid).maybeSingle();
  if (error || !data?.whatsapp || data.wa_verified_at) return null;
  return data.whatsapp as string;
}

/** Sama seperti di atas, untuk anggota yang sedang masuk. */
export async function myUnverifiedWa(): Promise<string | null> {
  if (isDemoMode) return null;
  const { user } = await getMe();
  return user ? unverifiedWa(await createClient(), user.id) : null;
}
