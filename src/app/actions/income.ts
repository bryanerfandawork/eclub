"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { cleanProfile } from "@/lib/income";

type Part = "income" | "potensi";

/** Simpan sebagian Peta Income: "income" (kesibukan, penghasilan, pengeluaran, rencana) atau "potensi" (minat-bakat, SWOT, aset). */
export async function saveIncome(raw: unknown, part: Part = "income"): Promise<{ ok?: boolean; error?: string }> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir, silakan masuk lagi." };
  const p = cleanProfile(raw);
  const cols =
    part === "potensi"
      ? { interests: p.interests, hobbies: p.hobbies, talents: p.talents, passions: p.passions, swot: p.swot, assets: p.assets }
      : { situation: p.situation, sources: p.sources, expenses: p.expenses, plans: p.plans };
  const { error } = await supabase.from("income_profiles").upsert({ user_id: user.id, ...cols, updated_at: new Date().toISOString() });
  if (error) {
    console.error("saveIncome", error);
    return { error: error.code === "42P01" ? "Fitur ini butuh SQL 020 dijalankan admin." : "Gagal menyimpan. Coba lagi." };
  }
  revalidatePath("/income");
  revalidatePath("/potensi");
  revalidatePath("/journey");
  revalidatePath("/dashboard");
  return { ok: true };
}

const KIND_KEY = /^[a-z0-9_-]{1,60}$/;

/** Peta Income dari catatan: ubah jenis satu sumber uang, atau pilih memakai catatan / taksiran (SQL 162). */
export async function saveNotePrefs(raw: { key?: string; kind?: string; fromNotes?: boolean }): Promise<{ ok?: boolean; error?: string }> {
  if (isDemoMode) return { error: "Mode demo: data belum bisa disimpan." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi berakhir, silakan masuk lagi." };
  const { data, error } = await supabase.from("income_profiles").select("kinds").maybeSingle();
  if (error) return { error: "Pilihan ini aktif setelah admin menjalankan SQL 162." };
  const patch: Record<string, unknown> = {};
  if (raw.key !== undefined) {
    if (!KIND_KEY.test(raw.key) || !["active", "massive", "passive"].includes(raw.kind ?? "")) return { error: "Pilihan tidak dikenal." };
    patch.kinds = { ...((data?.kinds as Record<string, string> | null) ?? {}), [raw.key]: raw.kind };
  }
  if (typeof raw.fromNotes === "boolean") patch.from_notes = raw.fromNotes;
  // updated_at sengaja tidak diubah: itu tanda taksiran terakhir diperbarui.
  const { error: e2 } = await supabase.from("income_profiles").upsert({ user_id: user.id, ...patch });
  if (e2) return { error: "Gagal menyimpan. Coba lagi." };
  revalidatePath("/income");
  revalidatePath("/target");
  return { ok: true };
}
