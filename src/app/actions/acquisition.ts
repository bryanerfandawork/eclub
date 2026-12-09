"use server";

import { revalidatePath } from "next/cache";
import { getAccount, isAdmin } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";

/** Simpan diskon & status kupon per platform (Admin > Sumber). Diskon kosong = ikut diskon kupon Plus umum. */
export async function saveCampaignCoupons(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: perubahan admin tidak disimpan." };
  if (!isAdmin((await getAccount()).role)) return { error: "Khusus admin." };
  const supabase = await createClient();
  const codes = formData.getAll("code").map(String);
  for (const code of codes) {
    const raw = String(formData.get(`pct_${code}`) ?? "").replace(/[^\d]/g, "");
    const pct = raw === "" ? null : Math.min(90, Number(raw));
    const { error } = await supabase
      .from("campaign_coupons")
      .update({ discount_pct: pct, active: formData.get(`active_${code}`) === "on" })
      .eq("code", code);
    if (error) return { error: "Gagal menyimpan. Sudah jalankan SQL 060?" };
  }
  const add = String(formData.get("new_code") ?? "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);
  if (add) {
    const platform = String(formData.get("new_platform") ?? "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 30) || "lainnya";
    const { error } = await supabase.from("campaign_coupons").insert({ code: add, platform });
    if (error) return { error: error.code === "23505" ? "Kode itu sudah ada." : "Gagal menambah kupon." };
  }
  revalidatePath("/admin/sumber");
  return { message: "Tersimpan ✓" };
}

/** Ganti link rahasia Google Sheets (link lama langsung mati). */
export async function rotateFeedLink(): Promise<void> {
  if (isDemoMode) return;
  if (!isAdmin((await getAccount()).role)) return;
  const { getFeedToken } = await import("@/lib/acquisition-feed");
  await getFeedToken(true);
  revalidatePath("/admin/sumber");
}
