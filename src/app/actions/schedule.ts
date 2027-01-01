"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { emailOrder } from "@/lib/email";
import { notifyEventCity, notifyMentoringMoved, notifyOrderCreated, notifyScheduleConfirmed } from "@/lib/whatsapp";
import { BONUS_NAME, EVENT_PAGES, eventTier } from "@/lib/event-offer";
import type { FormState } from "./auth";

const DEMO = { error: "Mode demo: pemesanan belum aktif." };

export async function bookMentoring(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const slot = String(formData.get("slot"));
  const goal = String(formData.get("goal") ?? "").trim();
  if (goal.length < 5) return { error: "Ceritakan singkat apa yang ingin dibahas, supaya mentor bisa bersiap." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("book_mentoring", { p_slot: slot, p_goal: goal });
  if (error) return { error: error.message.includes("function") ? "Fitur mentoring belum aktif (SQL tahap 13)." : error.message };
  if (data) {
    await Promise.all([notifyOrderCreated(String(data)), emailOrder(String(data), "created")]);
    redirect(`/pesanan/${data}`);
  }
  await notifyScheduleConfirmed("mentoring", slot);
  revalidatePath("/mentoring");
  return { message: "Jadwal terkonfirmasi ✓" };
}

export async function registerEvent(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const id = String(formData.get("event"));
  const supabase = await createClient();
  const tier = eventTier(formData.get("tier"));
  // p_tier hanya dikirim bila perlu, supaya event biasa tetap jalan sebelum SQL 168.
  const { data, error } = await supabase.rpc("register_event", tier === "guided" ? { p_event: id, p_tier: tier } : { p_event: id });
  if (error) return { error: error.message.includes("function") ? "Fitur event belum aktif (SQL tahap 13)." : error.message };
  if (data) {
    await Promise.all([notifyOrderCreated(String(data)), emailOrder(String(data), "created")]);
    // Pembeli baru membayar dulu, izin notifikasi ditanyakan sesudahnya (30 menit).
    const jar = await cookies();
    if (!jar.get("eclub_push_skip")) jar.set("eclub_push_skip", "1", { maxAge: 60 * 30, path: "/", sameSite: "lax" });
    redirect(`/pesanan/${data}`);
  }
  await notifyScheduleConfirmed("event", id);
  revalidatePath("/event");
  return { message: "Anda terdaftar ✓" };
}

/** Mengaktifkan bonus paket event (SQL 170). Syaratnya diperiksa di database. */
export async function claimEventBonus(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_event_bonus", { p_bonus: String(formData.get("bonus")) });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { message: `${data === "pro" ? BONUS_NAME.pro : BONUS_NAME.plus} sudah aktif ✓` };
}

// ---------- Admin ----------
function wibToIso(date: string, time: string) {
  return new Date(`${date}T${time}:00+07:00`).toISOString();
}
const money = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/[^\d]/g, "")) || 0;
const link = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return /^https:\/\//.test(s) ? s.slice(0, 500) : null;
};

export async function adminAddSlots(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const date = String(formData.get("date"));
  const times = String(formData.get("times") ?? "").split(/[,\s]+/).filter((t) => /^\d{1,2}[:.]\d{2}$/.test(t));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || times.length === 0) return { error: "Isi tanggal dan minimal satu jam, misal: 10:00, 14:00" };
  const base = {
    mentor: String(formData.get("mentor") ?? "").trim() || "Mentor EClub",
    topic: String(formData.get("topic") ?? "").trim() || "Mentoring bisnis 1-on-1",
    duration_min: Number(formData.get("duration")) || 60,
    price: money(formData.get("price")),
    plus_price: money(formData.get("plus_price")),
    meet_link: link(formData.get("meet_link")),
  };
  const rows = times.map((t) => ({ ...base, starts_at: wibToIso(date, t.replace(".", ":").padStart(5, "0")) }));
  const supabase = await createClient();
  const { error } = await supabase.from("mentoring_slots").insert(rows);
  if (error) return { error: "Gagal menyimpan: " + error.message };
  revalidatePath("/admin/jadwal");
  return { message: `${rows.length} slot ditambahkan.` };
}

/** Jadwal harian mentoring (SQL 174). Slot yang sudah dipesan tidak berubah, kecuali link meeting-nya. */
export async function adminSaveMentoring(_: FormState, fd: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const hours = [...new Set(String(fd.get("hours") ?? "").split(/[,\s]+/).filter(Boolean).map((h) => Number(h.replace(/[:.]00$/, ""))))].sort((a, b) => a - b);
  if (!hours.length || hours.some((h) => !Number.isInteger(h) || h < 0 || h > 23)) return { error: "Isi jam bulat, misalnya: 13, 14, 20, 21" };
  const duration = Number(fd.get("duration")) || 60;
  if (duration < 15 || duration > 240) return { error: "Durasi antara 15 dan 240 menit." };
  if (hours.some((h, i) => i > 0 && (h - hours[i - 1]) * 60 < duration)) return { error: "Jaraknya terlalu rapat untuk durasi itu. Ubah jam atau durasinya." };
  const price = money(fd.get("price")), plus_price = money(fd.get("plus_price")), intro = money(fd.get("intro_price"));
  const until = String(fd.get("intro_until") ?? "");
  if (!price) return { error: "Isi harga normal." };
  if (intro && intro >= price) return { error: "Harga perkenalan harus lebih rendah dari harga normal." };
  if (intro && !/^\d{4}-\d{2}-\d{2}$/.test(until)) return { error: "Isi tanggal terakhir harga perkenalan." };
  const shared = { mentor: String(fd.get("mentor") ?? "").trim() || "Bryan Erfanda Putra", meet_link: link(fd.get("meet_link")) };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mentoring_schedule")
    .update({ ...shared, active: fd.get("active") === "on", hours, duration_min: duration, price, plus_price, intro_price: intro || null, intro_until: intro ? new Date(Date.parse(wibToIso(until, "00:00")) + 86_400_000).toISOString() : null })
    .eq("id", true).select("id").maybeSingle();
  if (error || !data) return { error: "Gagal menyimpan. Pastikan SQL 174 sudah dijalankan." };
  const now = new Date().toISOString();
  await supabase.from("mentoring_slots").update(shared).eq("auto", true).gt("starts_at", now);
  const { data: booked } = await supabase.rpc("admin_mentoring");
  const busy = ((booked ?? []) as { id: string; booking: unknown }[]).filter((s) => s.booking).map((s) => s.id);
  const q = supabase.from("mentoring_slots").update({ duration_min: duration }).eq("auto", true).gt("starts_at", now);
  await (busy.length ? q.not("id", "in", `(${busy.join(",")})`) : q);
  refreshMentoring();
  return { message: "Jadwal tersimpan ✓" };
}

const refreshMentoring = () => ["/admin/jadwal", "/mentoring", "/learn", "/nyala-lagi"].forEach((p) => revalidatePath(p));

/** Tutup atau buka lagi satu hari. Sesi yang sudah dipesan tetap berjalan sampai dibatalkan satu per satu. */
export async function adminToggleMentoringDay(formData: FormData) {
  if (isDemoMode) return;
  const day = String(formData.get("day"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const supabase = await createClient();
  if (formData.get("off") === "1") await supabase.from("mentoring_off_days").delete().eq("day", day);
  else await supabase.from("mentoring_off_days").insert({ day });
  refreshMentoring();
}

/** Batalkan sesi yang sudah dipesan. Member mendapat sesinya kembali dan dikabari untuk memilih jam baru. */
export async function adminCancelMentoring(formData: FormData) {
  if (isDemoMode) return;
  const id = String(formData.get("id"));
  const { data, error } = await (await createClient()).rpc("admin_cancel_mentoring", { p_slot: id });
  if (!error && data) await notifyMentoringMoved(id, String(data));
  refreshMentoring();
}

export async function adminDeleteSlot(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  // Slot harian ditutup, bukan dihapus, supaya tidak terisi lagi. Slot buatan admin dihapus.
  const { data: closed } = await supabase.from("mentoring_slots").update({ closed: true }).eq("id", String(formData.get("id"))).eq("auto", true).select("id");
  if (!closed?.length) await supabase.from("mentoring_slots").delete().eq("id", String(formData.get("id")));
  refreshMentoring();
  revalidatePath("/");
}

export async function adminSaveEvent(_: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode) return DEMO;
  const title = String(formData.get("title") ?? "").trim();
  const date = String(formData.get("date"));
  const time = String(formData.get("time") ?? "19:00");
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Isi judul dan tanggal." };
  const row = {
    title,
    description: String(formData.get("description") ?? "").trim() || null,
    speaker: String(formData.get("speaker") ?? "").trim() || null,
    starts_at: wibToIso(date, time.padStart(5, "0")),
    duration_min: Number(formData.get("duration")) || 90,
    price: money(formData.get("price")),
    plus_price: money(formData.get("plus_price")),
    capacity: Number(formData.get("capacity")) || null,
    meet_link: link(formData.get("meet_link")),
    recording_url: link(formData.get("recording_url")),
    regency: /^\d{2}\.\d{2}$/.test(String(formData.get("regency") ?? "")) ? String(formData.get("regency")) : null,
    location: String(formData.get("location") ?? "").trim().slice(0, 200) || null,
  };
  const id = String(formData.get("id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  // Harga awal & paket Didampingi (SQL 168). Hanya dikirim bila bagiannya diisi/dibuka, supaya event biasa tidak bergantung pada SQL itu.
  if (formData.get("offer") === "1") {
    if (slug && !EVENT_PAGES[slug]) return { error: "Halaman acara tidak dikenal." };
    const until = String(formData.get("early_until") ?? "");
    const early = money(formData.get("early_price"));
    if (early && !/^\d{4}-\d{2}-\d{2}$/.test(until)) return { error: "Isi tanggal terakhir harga awal." };
    if (early && until > date) return { error: "Harga awal harus berakhir paling lambat di tanggal acara." };
    Object.assign(row, {
      slug: slug || null,
      early_price: early || null,
      // Berlaku sampai akhir hari itu.
      early_until: early ? new Date(Date.parse(wibToIso(until, "00:00")) + 86_400_000).toISOString() : null,
      guided_price: money(formData.get("guided_price")) || null,
      guided_capacity: Number(formData.get("guided_capacity")) || null,
    });
    // Bonus dan bahan (SQL 170). Hanya dikirim bila diisi, atau bila acaranya memang sudah punya kolom itu.
    const bonus = (k: string) => (["plus", "pro"].includes(String(formData.get(k))) ? String(formData.get(k)) : null);
    if (formData.get("mentoring_ready") === "1") Object.assign(row, { guided_mentoring: formData.get("guided_mentoring") === "on" });
    const extra = { bonus_solo: bonus("bonus_solo"), bonus_guided: bonus("bonus_guided"), materials_url: link(formData.get("materials_url")) };
    if (formData.get("bonus_ready") === "1" || Object.values(extra).some(Boolean)) {
      const days = Number(formData.get("bonus_days"));
      Object.assign(row, extra, { bonus_days: Number.isInteger(days) && days >= 0 && days <= 30 ? days : 7 });
    }
  }
  const supabase = await createClient();
  const res = id ? await supabase.from("events").update(row).eq("id", id).select("id").single() : await supabase.from("events").insert(row).select("id").single();
  if (res.error?.code === "23505") return { error: "Jadwal kedua untuk halaman ini butuh SQL 170. Jalankan dulu di Supabase, lalu simpan lagi." };
  if (res.error?.code === "PGRST204") return { error: "Bonus dan link bahan butuh SQL 170. Jalankan dulu di Supabase, lalu simpan lagi." };
  if (res.error) return { error: "Gagal menyimpan: " + res.error.message };
  revalidatePath("/admin/jadwal");
  revalidatePath("/event");
  revalidatePath("/nyala-lagi");
  revalidatePath("/");
  if (row.regency && formData.get("notify_city") === "on") {
    const r = await notifyEventCity(res.data.id);
    return { message: `Event tersimpan. WhatsApp terkirim ke ${r.sent} member di kota tersebut${r.total > r.sent ? ` (sisa ${r.total - r.sent}, klik "Kabari kota" lagi besok)` : ""}.` };
  }
  return { message: "Event tersimpan." };
}

export async function adminDeleteEvent(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  await supabase.from("events").delete().eq("id", String(formData.get("id")));
  revalidatePath("/admin/jadwal");
  revalidatePath("/event");
  revalidatePath("/nyala-lagi");
  revalidatePath("/");
}

export async function adminNotifyCity(formData: FormData) {
  if (isDemoMode) return;
  const supabase = await createClient();
  const { data: staff } = await supabase.rpc("is_staff");
  if (!staff) return;
  await notifyEventCity(String(formData.get("id")));
  revalidatePath("/admin/jadwal");
}
