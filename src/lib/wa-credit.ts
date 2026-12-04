import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_MONTHLY_CREDITS } from "./ai-actions";
import { waCreditCost } from "./pro-ai";
import { todayJakarta } from "./format";

/**
 * Kredit AI untuk Asisten WhatsApp (service role, karena webhook tidak punya sesi login).
 * Pembacaan pesan WA memakai pembaca aturan EClub (bukan model AI), tapi tetap memotong kredit
 * sesuai pengaturan Admin > Paket > Kredit AI Pro ("wa_credit_cost", bawaan 1 per pesan).
 * Urutan sama dengan fitur AI lain: kuota bulanan paket dulu, lalu Kredit AI tambahan.
 * Tidak dipotong: menu, stop pagi, mulai pagi, dan pengguna yang bukan Pro AI (bila admin membuka fitur untuk paket lain).
 */

type Admin = SupabaseClient;
export const WA_FREE_COMMAND = /^(menu|stop pagi|mulai pagi)\b/i;

const monthStart = () => new Date(`${todayJakarta().slice(0, 7)}-01T00:00:00+07:00`).toISOString();

export type WaCharge = { cost: number; source: "plan" | "topup" | null; poolLeft: number | null; balance: number };

export async function waCreditCheck(admin: Admin, uid: string): Promise<WaCharge> {
  const { data: cfg } = await admin.from("app_settings").select("key, value").in("key", ["wa_credit_cost", "ai_monthly_credits"]);
  const s = Object.fromEntries((cfg ?? []).map((r) => [r.key as string, r.value]));
  const cost = waCreditCost(s);
  if (cost <= 0) return { cost: 0, source: "plan", poolLeft: null, balance: 0 };
  const rawPool = s.ai_monthly_credits;
  const pool = rawPool === null || rawPool === "" ? null : Number(rawPool ?? DEFAULT_MONTHLY_CREDITS);
  const [month, credits] = await Promise.all([
    pool != null ? admin.from("ai_usage").select("credits").eq("user_id", uid).eq("source", "plan").gte("created_at", monthStart()).limit(5000) : Promise.resolve({ data: [], error: null }),
    admin.from("ai_credits").select("delta").eq("user_id", uid).limit(5000),
  ]);
  const used = month.error ? 0 : ((month.data ?? []) as { credits?: number }[]).reduce((n, r) => n + (Number(r.credits) || 0), 0);
  const poolLeft = pool == null || month.error ? null : Math.max(0, pool - used);
  const balance = credits.error ? 0 : ((credits.data ?? []) as { delta?: number }[]).reduce((n, r) => n + (Number(r.delta) || 0), 0);
  const source = poolLeft == null || poolLeft >= cost ? "plan" : balance >= cost ? "topup" : null;
  return { cost, source, poolLeft, balance };
}

/** Potong kredit setelah pesan diproses. Dicatat di ai_usage (feature wa_assistant) seperti fitur AI lain. */
export async function waCreditCharge(admin: Admin, uid: string, c: WaCharge): Promise<void> {
  if (c.cost <= 0 || !c.source) return;
  if (c.source === "topup") {
    const { data, error } = await admin.rpc("ai_credit_spend_for", { uid, n: c.cost, what: "Asisten WhatsApp" });
    if (error || data !== true) return;
  }
  await admin.from("ai_usage").insert({ user_id: uid, feature: "wa_assistant", units: 1, model: "wa-rules", credits: c.source === "plan" ? c.cost : 0, source: c.source });
}

export const waOutOfCredit = (site: string) =>
  `Kredit AI bulan ini sudah habis 🙏 Asisten WhatsApp memakai Kredit AI untuk setiap pesan.\n\nTambah Kredit AI di sini: ${site}/beli/kredit\nAtau tunggu kuota baru tanggal 1.\n\nSementara itu, mencatat di aplikasi tetap gratis: ${site}/today`;
