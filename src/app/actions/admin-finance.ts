"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const PATH = "/admin/keuangan";
// "1.500.000" / "1500000" / "0,7" / "0.7" → angka
const num = (v: FormDataEntryValue | null) => {
  let t = String(v ?? "").replace(/[^\d.,]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const per = (v: FormDataEntryValue | null) => (["month", "year", "percent"].includes(String(v)) ? String(v) : "month");

export async function saveCost(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  if (!name) return;
  const row = { name, amount: Math.min(num(formData.get("amount")), per(formData.get("per")) === "percent" ? 100 : 1e12), per: per(formData.get("per")), active: formData.get("active") === "on", note: String(formData.get("note") ?? "").trim().slice(0, 200) || null };
  if (id) await supabase.from("admin_costs").update(row).eq("id", id);
  else await supabase.from("admin_costs").insert(row);
  revalidatePath(PATH);
}

export async function deleteCost(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.from("admin_costs").delete().eq("id", String(formData.get("id") ?? ""));
  revalidatePath(PATH);
}

export async function saveUsdRate(formData: FormData) {
  if (isDemoMode) return;
  const rate = Math.round(num(formData.get("usd_idr_rate")));
  if (rate < 1000 || rate > 100000) return;
  const supabase = await createClient();
  await supabase.rpc("admin_set_setting", { skey: "usd_idr_rate", svalue: rate });
  revalidatePath(PATH);
  revalidatePath("/admin");
}
