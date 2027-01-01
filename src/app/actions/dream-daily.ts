"use server";

import { revalidatePath } from "next/cache";
import { isMoment } from "@/lib/dream-daily";
import { canDreamDaily, getDreamFocus, getMainDream } from "@/lib/dream-daily-server";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";
import { saveTx } from "./finance";
import { addDaily } from "./growth";

const DEMO = { error: "Mode demo: belum bisa disimpan." };
const NEED = "Bagian ini aktif setelah admin menjalankan SQL 177.";
const uuid = (v: unknown) => (/^[0-9a-f-]{36}$/i.test(String(v ?? "")) ? String(v) : "");
const money = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/[^\d]/g, "")) || 0;
const form = (v: Record<string, string>) => {
  const f = new FormData();
  for (const [k, x] of Object.entries(v)) f.set(k, x);
  return f;
};
const refresh = (id: string) => {
  for (const p of ["/today", "/dashboard", "/goals", `/goals/${id}`]) revalidatePath(p);
};

/**
 * Jadwalkan satu langkah mimpi untuk hari ini. Tiga bentuk:
 * langkah yang sudah ada (step_id), sebagian kecilnya saja (step_id + part), atau langkah baru yang ditulis di tempat (title).
 */
export async function startStep(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const dream = uuid(f.get("dream_id"));
  let step = uuid(f.get("step_id"));
  const part = String(f.get("part") ?? "").trim().slice(0, 160);
  let title = String(f.get("title") ?? "").trim().slice(0, 160);
  const db = await createClient();
  if (step) {
    const { data } = await db.from("dream_actions").select("title, done").eq("id", step).eq("dream_id", dream).maybeSingle();
    if (!data || data.done) return { error: "Langkah ini sudah selesai atau sudah dihapus. Pilih yang lain." };
    title = part || (data.title as string);
  } else {
    if (!title) return { error: "Tuliskan langkah kecilnya dulu." };
    const { data, error } = await db.from("dream_actions").insert({ dream_id: dream, title }).select("id").single();
    if (error || !data) return { error: "Langkah belum tersimpan. Coba lagi sebentar." };
    step = data.id as string;
  }
  const r = await addDaily(undefined, form({ title, dream_id: dream, step_id: step, ...(part ? { part: "1" } : {}) }));
  if (r?.error) return r;
  const moment = f.get("moment");
  // Tombol cepat ada di semua mimpi. Hanya mimpi utama yang menyimpan pilihan waktu, supaya mimpi utama tidak berganti diam-diam.
  if (isMoment(moment) && (await getMainDream())?.id === dream) {
    const { focus } = await getDreamFocus();
    if (focus?.moment !== moment) await db.from("dream_focus").upsert({ dream_id: dream, moment, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  }
  refresh(dream);
  return { message: "Masuk ke daftar hari ini ✓" };
}

/** Sisihkan uang dari kantong sendiri untuk mimpi. Jalannya sama dengan Catat › Tabung untuk mimpi, jadi saldo bebasnya tetap dijaga. */
export async function setAside(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const dream = uuid(f.get("dream_id"));
  const pocket = uuid(f.get("pocket_id"));
  const amount = money(f.get("amount"));
  if (!amount) return { error: "Pilih atau tulis nominalnya dulu." };
  const r = await saveTx(undefined, form({ kind: "transfer", category: "tabung", amount: String(amount), dream_id: dream, pocket_id: pocket, to_pocket_id: pocket }));
  if (r?.error) return r;
  // Nominal yang dipilih menjadi kebiasaan: besok langsung ditawarkan lagi. Hanya untuk mimpi utama, supaya mimpi utama tidak berganti diam-diam.
  if (f.get("remember") === "1" && (await getMainDream())?.id === dream) {
    const db = await createClient();
    await db.from("dream_focus").upsert({ dream_id: dream, amount, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  }
  refresh(dream);
  return { message: `Rp${amount.toLocaleString("id-ID")} sudah disisihkan ✓` };
}

/** Jadikan mimpi utama, atau ubah waktu luang, uang per hari, dan pengingatnya. */
export async function saveFocus(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const dream = uuid(f.get("dream_id"));
  const row: Record<string, unknown> = { dream_id: dream, updated_at: new Date().toISOString() };
  if (f.has("moment")) row.moment = isMoment(f.get("moment")) ? f.get("moment") : null;
  if (f.has("amount")) row.amount = money(f.get("amount")) || null;
  if (f.has("remind")) {
    const on = f.getAll("remind").includes("1");
    if (on && !(await canDreamDaily())) return { error: "Pengingat langkah mimpi khusus member Plus." };
    if (on && !row.moment) return { error: "Pilih dulu waktu luangnya, supaya EClub tahu kapan mengingatkan." };
    row.remind = on;
  }
  const db = await createClient();
  const { error } = await db.from("dream_focus").upsert(row, { onConflict: "user_id" });
  if (error) return { error: /dream_focus/.test(error.message) && /schema cache|does not exist/i.test(error.message) ? NEED : "Belum tersimpan. Coba lagi sebentar." };
  refresh(dream);
  return { message: f.has("moment") ? "Tersimpan ✓" : "Ini mimpi utama Anda sekarang ✓" };
}
