"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMyWaGroups } from "@/lib/wa-group-server";
import type { WaGroup, WaGroupKind } from "@/lib/wa-group";
import type { FormState } from "./auth";

/** Grup yang perlu diajak lewat pop-up sekarang (satu saja, member dulu). */
export async function nextWaGroup(): Promise<WaGroup | null> {
  return (await getMyWaGroups()).find((g) => g.active && !g.joined && !g.snoozed) ?? null;
}

export async function markWaGroup(kind: WaGroupKind, action: "clicked" | "joined" | "later"): Promise<boolean> {
  if (isDemoMode) return true;
  const supabase = await createClient();
  const { error } = await supabase.rpc("wa_group_mark", { p_kind: kind, p_action: action });
  return !error;
}

/** Buang ekor link salinan WhatsApp (?s=…&p=…), cukup kode undangannya. */
const cleanInvite = (v: FormDataEntryValue | null) => String(v ?? "").trim().replace(/[?#].*$/, "").slice(0, 300);

export async function adminSaveWaGroups(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: perubahan belum bisa disimpan." };
  const grace = String(formData.get("grace") ?? "").replace(/[^\d]/g, "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_wa_group_save", {
    p_member: cleanInvite(formData.get("member")),
    p_affiliate: cleanInvite(formData.get("affiliate")),
    p_grace: grace === "" ? 30 : Math.min(365, Number(grace)),
  });
  if (error) return { error: error.message.includes("function") ? "Fitur ini aktif setelah SQL 129 dijalankan." : error.message };
  revalidatePath("/", "layout");
  return { message: "Tersimpan ✓" };
}

export async function adminWaGroupRemoved(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.rpc("admin_wa_group_removed", { p_user: String(formData.get("user_id")), p_kind: String(formData.get("kind")) });
  revalidatePath("/admin/grup-wa");
}
