"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/format";
import { getLimit } from "@/lib/plans";
import type { FormState } from "./auth";

const ID = /^[0-9a-f-]{36}$/i;
const NOT_READY = "Target Jualan tersimpan setelah admin menjalankan SQL 084.";
const s = (f: FormData, k: string, max = 160) => String(f.get(k) ?? "").trim().slice(0, max);
const n = (f: FormData, k: string) => Math.max(0, Math.round(Number(String(f.get(k) ?? "").replace(/[^\d]/g, "")) || 0));

function refresh() {
  revalidatePath("/target");
  revalidatePath("/today");
  revalidatePath("/tim");
}

/**
 * Simpan target jualan (Gratis: target + progres di Hari ini).
 * "auto" = juga jadi tugas rutin harian di Aktivitas usaha (khusus Plus, fitur 'target_auto').
 */
export async function saveTarget(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: target tidak disimpan." };
  const product = s(f, "product", 80);
  const units = Math.min(100000, n(f, "units"));
  const price = n(f, "price");
  const perDay = n(f, "per_day");
  const dreamRaw = s(f, "dream_id", 40);
  const dreamId = ID.test(dreamRaw) ? dreamRaw : null;
  const dreamTitle = s(f, "dream_title", 160) || null;
  const auto = f.get("auto") === "on";
  if (!product) return { error: "Tulis nama produknya." };
  if (units < 1) return { error: "Jumlah jual per hari minimal 1." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return { error: "Silakan masuk dulu." };

  const { data: old, error: e0 } = await supabase.from("daily_targets").select("workspace_id, repeat_id").maybeSingle();
  if (e0) return { error: NOT_READY };

  let workspaceId: string | null = (old?.workspace_id as string | null) ?? null;
  let repeatId: string | null = (old?.repeat_id as string | null) ?? null;
  const title = `Jual ${units} ${product}${dreamTitle ? ` (target ${dreamTitle})` : ""}`.slice(0, 160);

  if (auto) {
    if ((await getLimit("target_auto")) === 0) return { error: "Tugas otomatis setiap hari khusus member Plus. Target tetap bisa disimpan tanpa centang ini." };
    const place = s(f, "workspace_id", 40);
    if (ID.test(place)) workspaceId = place;
    if (!workspaceId || place === "new") {
      const { data: wid, error } = await supabase.rpc("ws_create_solo", { p_name: "Usaha saya", p_dream: dreamId, p_icon: "🛒" });
      if (error || !wid) return { error: error?.message ?? "Gagal membuat Aktivitas usaha." };
      workspaceId = wid as string;
      repeatId = null;
    }
    // Aturan lama di aktivitas lain → hentikan, lalu buat baru di tempat yang dipilih.
    if (repeatId) {
      const { data: r } = await supabase.from("ws_repeats").select("workspace_id").eq("id", repeatId).maybeSingle();
      if (!r || r.workspace_id !== workspaceId) {
        if (r) await supabase.from("ws_repeats").update({ active: false }).eq("id", repeatId);
        repeatId = null;
      }
    }
    if (repeatId) {
      await supabase.from("ws_repeats").update({ title, active: true, end_date: null }).eq("id", repeatId);
    } else {
      const { data: r, error } = await supabase
        .from("ws_repeats")
        .insert({ workspace_id: workspaceId, title, description: "Dibuat dari Target Jualan. Progres terisi dari Kasir & uang masuk usaha.", assignee_id: uid, freq: "daily", days: [], items: [], start_date: todayJakarta(), created_by: uid })
        .select("id")
        .single();
      if (error || !r) return { error: "Gagal membuat tugas rutin. Pastikan paket Plus aktif." };
      repeatId = r.id as string;
    }
    await supabase.rpc("ws_repeat_run", { p_ws: workspaceId });
  } else if (repeatId) {
    await supabase.from("ws_repeats").update({ active: false }).eq("id", repeatId);
    repeatId = null;
  }

  const { error } = await supabase.from("daily_targets").upsert({ user_id: uid, dream_id: dreamId, dream_title: dreamTitle, product, units, price, per_day: perDay, workspace_id: auto ? workspaceId : null, repeat_id: repeatId, updated_at: new Date().toISOString() });
  if (error) return { error: NOT_READY };
  refresh();
  return { message: auto ? "Target disimpan ✓ Tugas harian sudah muncul di Aktivitas & Hari ini." : "Target disimpan ✓ Progresnya tampil di Hari ini." };
}

/** Hentikan target jualan (tugas rutinnya ikut berhenti; riwayat tugas tetap ada). */
export async function stopTarget() {
  if (isDemoMode) return;
  const supabase = await createClient();
  const { data } = await supabase.from("daily_targets").select("repeat_id").maybeSingle();
  if (data?.repeat_id) await supabase.from("ws_repeats").update({ active: false }).eq("id", data.repeat_id);
  await supabase.from("daily_targets").delete().not("user_id", "is", null);
  refresh();
}
