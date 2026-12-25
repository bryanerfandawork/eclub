"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getAccount, isAdmin } from "@/lib/plans";
import { getMyShop } from "@/lib/shop-server";
import { addTask } from "./team";
import type { FormState } from "./auth";

const DEMO = "Mode demo: belum bisa disimpan.";
const NEED = "Fitur ini aktif setelah SQL 134 dijalankan.";
const UUID = /^[0-9a-f-]{36}$/;
const clean = (m: string) => (/does not exist|schema cache|Could not find/i.test(m) ? NEED : m.replace(/^.*?: /, ""));

/** Pemilik Plus/admin atas bisnis yang sedang dibuka. */
async function ownerShop() {
  const ctx = await getMyShop();
  if (!ctx.shop || !ctx.access.owner) return null;
  const a = await getAccount();
  return a.plan === "plus" || isAdmin(a.role) ? ctx.shop : null;
}

/**
 * Beri tugas ke anggota tim bisnis (Bisnisku > Tim > orangnya). Tugasnya tetap tugas Aktivitas biasa,
 * jadi muncul di Hari ini orangnya, bisa dilaporkan, di-ACC, dan masuk laporan. Akun gratis dibatasi per bisnis (SQL 134).
 */
export async function giveBizTask(state: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: DEMO };
  const shop = await ownerShop();
  if (!shop) return { error: "Hanya pemilik bisnis dengan paket Plus yang bisa memberi tugas dari sini." };
  const ws = String(f.get("ws") ?? "");
  const user = String(f.get("assignee") ?? "");
  if (!UUID.test(ws) || !UUID.test(user)) return { error: "Pilih aktivitasnya dulu." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("shop_crew_add", { p_shop: shop.id, p_user: user, p_ws: ws });
  if (error) return { error: clean(error.message) };
  const res = await addTask(state, f);
  if (!res?.error) revalidatePath(`/bisnis/tim/${user}`);
  return res;
}

/** Lepas orang dari tim bisnis (peran operator + tanda tugas), supaya kuota akun gratis kosong lagi. Tugas lama tetap ada. */
export async function releaseCrew(f: FormData) {
  if (isDemoMode) return;
  const shop = await ownerShop();
  const user = String(f.get("user_id") ?? "");
  if (!shop || !UUID.test(user)) return;
  const supabase = await createClient();
  await Promise.all([
    supabase.from("shop_crew").delete().eq("shop_id", shop.id).eq("user_id", user),
    supabase.from("shop_operators").delete().eq("shop_id", shop.id).eq("user_id", user),
  ]);
  revalidatePath("/bisnis/tim");
  revalidatePath(`/bisnis/tim/${user}`);
}
