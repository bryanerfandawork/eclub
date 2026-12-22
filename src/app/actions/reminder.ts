"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";
import { todayJakarta } from "@/lib/format";
import { getReminderAccess } from "@/lib/reminder-server";
import { addDays, CATEGORIES, defaultOffsets, isDate, nextAfter, OFFSETS, type Every, type Flow, type Reminder } from "@/lib/reminder";
import { saveTx } from "./finance";
import type { FormState } from "./auth";

const DEMO: FormState = { error: "Mode demo: belum bisa disimpan." };
const NEED_SQL = "Menu Pengingat aktif setelah admin menjalankan SQL 118.";
const str = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const money = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/[^\d]/g, "")) || 0;
const isId = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

function refresh() {
  for (const p of ["/pengingat", "/today", "/keuangan", "/keuangan/laporan"]) revalidatePath(p);
}

async function countActive() {
  const supabase = await createClient();
  const { count, error } = await supabase.from("reminders").select("id", { count: "exact", head: true }).eq("status", "active");
  return error ? null : (count ?? 0);
}

const fullMsg = (max: number) => `Paket Gratis bisa ${max} pengingat aktif. Buka Plus supaya tanpa batas, atau hapus yang lama dulu.`;

/** Tambah atau ubah pengingat. Hak paket diperiksa di sini. */
export async function saveReminder(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const { user } = await getMe();
  if (!user) return { error: "Sesi berakhir. Silakan masuk lagi." };
  const id = str(f, "id", 36);
  const title = str(f, "title", 80);
  if (!title) return { error: "Tulis nama pengingatnya." };
  const due = str(f, "due_date", 10);
  if (!isDate(due)) return { error: "Isi tanggal jatuh temponya." };
  const { max, smart } = await getReminderAccess();

  const rawEvery = str(f, "every", 8) as Every;
  const every: Every = ["once", "day", "week", "month", "year"].includes(rawEvery) ? rawEvery : "month";
  let every_n = Math.min(120, Math.max(1, Math.floor(Number(f.get("every_n")) || 1)));
  if (every === "once") every_n = 1;

  const supabase = await createClient();
  let old: Reminder | null = null;
  if (id) {
    if (!isId(id)) return { error: "Pengingat tidak ditemukan." };
    const { data } = await supabase.from("reminders").select("*").eq("id", id).maybeSingle();
    old = data as Reminder | null;
    if (!old) return { error: "Pengingat tidak ditemukan." };
  } else {
    const n = await countActive();
    if (n === null) return { error: NEED_SQL };
    if (max !== null && n >= max) return { error: fullMsg(max) };
  }
  // Ulangan custom = Plus. Pengingat lama yang sudah custom tetap boleh disimpan.
  if (!smart && every_n > 1 && !(old && old.every === every && old.every_n === every_n)) return { error: "Ulangan custom (misalnya tiap 3 bulan) terbuka di Plus." };

  let category = str(f, "category", 40) || "Lainnya";
  const own = str(f, "own_category", 40);
  if (own && smart) category = own;
  else if (!smart && !(CATEGORIES as readonly string[]).includes(category) && category !== old?.category) category = "Lainnya";

  const picked = f.getAll("offsets").map(Number).filter((n) => (OFFSETS as readonly number[]).includes(n));
  // Gratis: jadwal H-x & jam lama (dari masa Plus) disimpan saja, tidak dipakai.
  const offsets = smart ? (picked.length ? picked : defaultOffsets(every)) : (old?.offsets ?? [0]);
  const hour = smart ? Math.min(21, Math.max(5, Math.floor(Number(f.get("remind_hour") ?? 7) || 7))) : (old?.remind_hour ?? 7);
  const rawFlow = str(f, "flow", 4) as Flow;
  const flow: Flow = ["out", "in", "none"].includes(rawFlow) ? rawFlow : "out";
  const amount = flow === "none" ? 0 : money(f.get("amount"));
  const dueChanged = !old || old.due_date !== due || old.every !== every || old.every_n !== every_n;

  const row = {
    title,
    emoji: str(f, "emoji", 8) || "🔔",
    category,
    amount: amount || null,
    flow,
    every,
    every_n,
    due_date: due,
    anchor_date: dueChanged ? due : old!.anchor_date,
    offsets: [...new Set(offsets)].sort((a, b) => b - a),
    remind_hour: hour,
    is_business: smart ? f.get("is_business") === "on" || category === "Usaha" : (old?.is_business ?? false),
    fin_category: str(f, "fin_category", 40) || old?.fin_category || null,
    note: str(f, "note", 300) || null,
    ...(dueChanged ? { snooze_until: null, status: "active" } : {}),
  };
  if (id) {
    const { error } = await supabase.from("reminders").update(row).eq("id", id);
    if (error) return { error: "Gagal menyimpan. Coba lagi sebentar." };
    refresh();
    revalidatePath(`/pengingat/${id}`);
    return { message: "Tersimpan ✓", refresh: true };
  }
  const { error } = await supabase.from("reminders").insert(row);
  if (error) return { error: /does not exist|schema cache/i.test(error.message) ? NEED_SQL : "Gagal menyimpan. Coba lagi sebentar." };
  refresh();
  redirect("/pengingat?pesan=" + encodeURIComponent("Pengingat tersimpan ✓"));
}

async function load(id: string) {
  if (!isId(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("reminders").select("*").eq("id", id).maybeSingle();
  return data ? { supabase, r: data as Reminder } : null;
}

/** Maju ke jatuh tempo berikutnya (atau tutup bila sekali saja). */
async function advance(supabase: Awaited<ReturnType<typeof createClient>>, r: Reminder) {
  const next = nextAfter(r, todayJakarta());
  await supabase.from("reminders").update(next ? { due_date: next, snooze_until: null } : { status: "done", snooze_until: null }).eq("id", r.id);
  return next;
}

const nextMsg = (next: string | null) =>
  next ? `Berikutnya ${new Date(`${next}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}.` : "Pengingat ini selesai.";

/**
 * "Selesai": catat riwayat (satu per jatuh tempo, jadi tombol yang ditekan dua kali tidak mencatat uang dua kali),
 * lalu bila diminta catat uangnya di Keuangan lewat jalur yang sama dengan form Catat.
 */
export async function doneReminder(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const found = await load(str(f, "id", 36));
  if (!found) return { error: "Pengingat tidak ditemukan." };
  const { supabase, r } = found;
  if (str(f, "due", 10) !== r.due_date || r.status !== "active") return { message: "Sudah ditandai selesai.", refresh: true };
  const record = r.flow !== "none" && f.get("record") === "on";
  const amount = money(f.get("amount"));
  if (record && !amount) return { error: "Isi nominalnya dulu, atau matikan \"Catat di Keuangan\"." };
  if (record && !f.get("pocket_id")) return { error: "Pilih rekening atau kantongnya." };
  const proof = /^https:\/\/\S+$/.test(String(f.get("proof_url") ?? "").trim()) ? String(f.get("proof_url")).trim().slice(0, 500) : null;

  const { data: log, error } = await supabase
    .from("reminder_logs")
    .insert({ reminder_id: r.id, due_date: r.due_date, action: "done", amount: amount || null, recorded: record, proof_url: proof })
    .select("id")
    .single();
  if (error || !log) {
    if (error?.code !== "23505") return { error: "Gagal menyimpan. Coba lagi sebentar." };
    // Jatuh tempo ini sudah pernah ditandai: jangan catat uang lagi, cukup majukan.
    const n = await advance(supabase, r);
    refresh();
    return { message: `Jatuh tempo ini sudah pernah ditandai. ${nextMsg(n)}`, refresh: true };
  }
  if (record) {
    const tx = new FormData();
    tx.set("kind", r.flow);
    tx.set("amount", String(amount));
    tx.set("category", str(f, "fin_category", 40) || "lain");
    tx.set("wallet", str(f, "wallet", 10) || "personal");
    tx.set("pocket_id", str(f, "pocket_id", 36));
    tx.set("tx_date", str(f, "tx_date", 10) || todayJakarta());
    tx.set("note", r.title);
    if (proof) tx.set("proof_url", proof);
    const res = await saveTx({}, tx);
    if (res?.error) {
      await supabase.from("reminder_logs").delete().eq("id", log.id);
      return { error: /mimpi/i.test(res.error) ? "Saldo kantong ini sebagian disisihkan untuk mimpi. Pilih kantong lain, atau matikan \"Catat di Keuangan\" lalu catat dari menu Keuangan." : res.error };
    }
    await supabase.from("reminders").update({ pocket_id: str(f, "pocket_id", 36), fin_category: str(f, "fin_category", 40) || null, amount }).eq("id", r.id);
  }
  const next = await advance(supabase, r);
  refresh();
  revalidatePath(`/pengingat/${r.id}`);
  return { message: `Selesai ✓ ${record ? "Tercatat di Keuangan. " : ""}${nextMsg(next)}`, refresh: true };
}

export async function skipReminder(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const found = await load(str(f, "id", 36));
  if (!found) return { error: "Pengingat tidak ditemukan." };
  const { supabase, r } = found;
  if (str(f, "due", 10) !== r.due_date || r.status !== "active") return { message: "Sudah diperbarui.", refresh: true };
  await supabase.from("reminder_logs").insert({ reminder_id: r.id, due_date: r.due_date, action: "skip" });
  const next = await advance(supabase, r);
  refresh();
  revalidatePath(`/pengingat/${r.id}`);
  return { message: `Dilewati. ${nextMsg(next)}`, refresh: true };
}

export async function snoozeReminder(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const { smart } = await getReminderAccess();
  if (!smart) return { error: "\"Ingatkan besok\" terbuka di Plus." };
  const found = await load(str(f, "id", 36));
  if (!found) return { error: "Pengingat tidak ditemukan." };
  await found.supabase.from("reminders").update({ snooze_until: addDays(todayJakarta(), 1) }).eq("id", found.r.id);
  refresh();
  revalidatePath(`/pengingat/${found.r.id}`);
  return { message: "Baik, diingatkan lagi besok.", refresh: true };
}

/** Jeda / jalankan lagi. */
export async function toggleReminder(_: FormState, f: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const found = await load(str(f, "id", 36));
  if (!found) return { error: "Pengingat tidak ditemukan." };
  const { supabase, r } = found;
  if (r.status !== "active") {
    const { max } = await getReminderAccess();
    if (max !== null && ((await countActive()) ?? 0) >= max) return { error: fullMsg(max) };
  }
  await supabase.from("reminders").update({ status: r.status === "active" ? "paused" : "active" }).eq("id", r.id);
  refresh();
  revalidatePath(`/pengingat/${r.id}`);
  return { message: r.status === "active" ? "Dijeda." : "Aktif lagi ✓", refresh: true };
}

export async function deleteReminder(f: FormData) {
  if (isDemoMode) return;
  const id = str(f, "id", 36);
  if (!isId(id)) return;
  const supabase = await createClient();
  await supabase.from("reminders").delete().eq("id", id);
  refresh();
  redirect("/pengingat?pesan=" + encodeURIComponent("Pengingat dihapus."));
}
