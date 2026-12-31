"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/format";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import type { FormState } from "./auth";

const ID = /^[0-9a-f-]{36}$/i;
const NOT_READY = "Target bisa disimpan setelah admin menjalankan SQL 162.";
const s = (f: FormData, k: string, max = 160) => String(f.get(k) ?? "").trim().slice(0, max);
const n = (f: FormData, k: string) => Math.max(0, Math.round(Number(String(f.get(k) ?? "").replace(/[^\d]/g, "")) || 0));

function refresh() {
  revalidatePath("/target");
  revalidatePath("/today");
  revalidatePath("/tim");
  revalidatePath("/bisnis");
}

const SOURCE = /^(personal|cat:[a-z0-9_-]{1,60}|book:[0-9a-f-]{36})$/;

/** Pesan dari database: batas paket ditulis apa adanya, nama dobel dijelaskan. */
const why = (e: { code?: string; message?: string }) =>
  e.code === "23505" ? "Target dengan nama itu sudah ada. Ubah yang lama saja." : /Paket Anda bisa/.test(e.message ?? "") ? e.message! : "Gagal menyimpan. Coba lagi.";

/**
 * Simpan target (SQL 162). id terisi = mengubah target itu.
 * Jenis sell: jual N produk per hari; "auto" = juga jadi tugas rutin harian di Aktivitas usaha (Plus, fitur 'target_auto').
 * Jenis money: uang masuk per bulan dari satu sumber.
 */
export async function saveTarget(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return { error: "Mode demo: target tidak disimpan." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return { error: "Silakan masuk dulu." };

  const kind = f.get("kind") === "money" ? "money" : "sell";
  const product = s(f, "product", 80);
  const dreamRaw = s(f, "dream_id", 40);
  const dreamId = ID.test(dreamRaw) ? dreamRaw : null;
  const dreamTitle = s(f, "dream_title", 160) || null;
  const idRaw = s(f, "id", 40);
  const id = ID.test(idRaw) ? idRaw : null;
  if (!product) return { error: kind === "sell" ? "Tulis nama produknya." : "Tulis nama targetnya." };

  const { data: old, error: e0 } = await supabase.from("daily_targets").select("id, workspace_id, repeat_id").eq("id", id ?? "00000000-0000-0000-0000-000000000000").maybeSingle();
  if (e0) return { error: NOT_READY };
  if (id && !old) return { error: "Target ini sudah tidak ada. Muat ulang halamannya." };
  // Target baru: cek batas paket lebih dulu, supaya tugas rutin tidak telanjur dibuat.
  if (!id) {
    const [limit, acc, { count }] = await Promise.all([getLimit("targets"), getAccount(), supabase.from("daily_targets").select("id", { count: "exact", head: true })]);
    if (limit !== null && (count ?? 0) >= limit && !isAdmin(acc.role)) return { error: `Paket Anda bisa memakai ${limit} target. Hentikan yang lama atau upgrade ke Plus.` };
  }

  const base = { user_id: uid, kind, product, dream_id: dreamId, dream_title: dreamTitle, updated_at: new Date().toISOString() };
  const save = (row: Record<string, unknown>) => (id ? supabase.from("daily_targets").update(row).eq("id", id) : supabase.from("daily_targets").insert(row));
  let workspaceId: string | null = (old?.workspace_id as string | null) ?? null;
  let repeatId: string | null = (old?.repeat_id as string | null) ?? null;

  if (kind === "money") {
    const amount = n(f, "amount");
    const source = s(f, "source", 80);
    if (amount < 1 || amount > 99_999_999_999) return { error: "Isi target uangnya per bulan." };
    if (!SOURCE.test(source)) return { error: "Pilih uang mana yang dihitung." };
    const { error } = await save({ ...base, amount, source, units: 1, price: 0, per_day: Math.ceil(amount / 30), product_id: null, workspace_id: null, repeat_id: null });
    if (error) return { error: why(error) };
    // Sebelumnya target jualan dengan tugas otomatis: tugasnya ikut berhenti.
    if (repeatId) await supabase.from("ws_repeats").update({ active: false }).eq("id", repeatId);
    refresh();
    return { message: "Target disimpan ✓ Progresnya tampil di Hari ini." };
  }

  const units = Math.min(100000, n(f, "units"));
  const price = n(f, "price");
  const perDay = n(f, "per_day");
  const pidRaw = s(f, "product_id", 40);
  const productId = ID.test(pidRaw) ? pidRaw : null;
  const auto = f.get("auto") === "on";
  if (units < 1) return { error: "Jumlah jual per hari minimal 1." };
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
        .insert({ workspace_id: workspaceId, title, description: "Dibuat dari Target. Progres terisi dari Kasir & uang masuk usaha.", assignee_id: uid, freq: "daily", days: [], items: [], start_date: todayJakarta(), created_by: uid })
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

  const { error } = await save({ ...base, units, price, per_day: perDay, product_id: productId, amount: 0, source: null, workspace_id: auto ? workspaceId : null, repeat_id: repeatId });
  if (error) {
    // Tugas rutin yang baru dibuat jangan tertinggal bila targetnya gagal disimpan.
    if (repeatId && repeatId !== old?.repeat_id) await supabase.from("ws_repeats").update({ active: false }).eq("id", repeatId);
    return { error: why(error) };
  }
  refresh();
  return { message: auto ? "Target disimpan ✓ Tugas harian sudah muncul di Aktivitas & Hari ini." : "Target disimpan ✓ Progresnya tampil di Hari ini." };
}

/** Hentikan satu target (tugas rutinnya ikut berhenti; riwayat tugas tetap ada). */
export async function stopTarget(f: FormData) {
  if (isDemoMode) return;
  const id = s(f, "id", 40);
  if (!ID.test(id)) return;
  const supabase = await createClient();
  const { data } = await supabase.from("daily_targets").select("repeat_id").eq("id", id).maybeSingle();
  if (data?.repeat_id) await supabase.from("ws_repeats").update({ active: false }).eq("id", data.repeat_id);
  await supabase.from("daily_targets").delete().eq("id", id);
  refresh();
}
