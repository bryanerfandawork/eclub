"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/me";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { todayJakarta } from "@/lib/format";
import { allowRequest, RATE_MSG } from "@/lib/rate-limit";
import { DIARY_POINTS, diaryFull, diaryMonthCount, kreatifMonthCount } from "@/lib/diary-server";
import { MOODS, PAPERS } from "@/lib/diary";
import { pageText, plusOnlyIn, sanitizePage, type JournalPage } from "@/lib/jurnal";
import { addDaily } from "./growth";
import { postMoment } from "./linimasa";

export type DiaryResult = { ok: boolean; error?: string; info?: string; id?: string; points?: number };

const DEMO = "Mode demo: tidak disimpan.";
const NOT_READY = "Diary sedang disiapkan (admin perlu menjalankan SQL 104).";
const LOCKED = "Diary sedang terkunci. Masukkan PIN dulu.";
const PLUS = "Fitur ini khusus member Plus.";

const friendly = (m: string) => (/relation .* does not exist|diary_|schema cache|function .* does not exist/i.test(m) ? NOT_READY : /row-level security|violates/i.test(m) ? LOCKED : "Belum bisa menyimpan. Coba lagi sebentar.");

function done() {
  revalidatePath("/diary");
}

async function rpcText(fn: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { error: friendly(error.message) } as const;
  return { value: String(data ?? "") } as const;
}

export async function unlockDiary(pin: string): Promise<DiaryResult> {
  if (isDemoMode) return { ok: true };
  if (!(await allowRequest("diary-pin", 20, 10 * 60_000))) return { ok: false, error: RATE_MSG };
  const r = await rpcText("diary_unlock", { p_pin: String(pin ?? "").slice(0, 8) });
  if ("error" in r) return { ok: false, error: r.error };
  if (r.value === "tunggu") return { ok: false, error: "Terlalu banyak salah. Tunggu 5 menit lalu coba lagi." };
  if (r.value !== "ok") return { ok: false, error: "PIN salah." };
  done();
  return { ok: true };
}

export async function lockDiary(): Promise<DiaryResult> {
  if (isDemoMode) return { ok: true };
  const supabase = await createClient();
  await supabase.rpc("diary_lock");
  done();
  return { ok: true };
}

/** Atur / ganti PIN (4-8 angka). Lupa PIN: masuk ulang ke akun, lalu dalam 10 menit boleh tanpa PIN lama. */
export async function setDiaryPin(oldPin: string | null, newPin: string): Promise<DiaryResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  if (!/^\d{4,8}$/.test(newPin)) return { ok: false, error: "PIN harus 4 sampai 8 angka." };
  if (!(await allowRequest("diary-pin", 20, 10 * 60_000))) return { ok: false, error: RATE_MSG };
  const r = await rpcText("diary_set_pin", { p_old: oldPin || null, p_new: newPin });
  if ("error" in r) return { ok: false, error: r.error };
  if (r.value === "salah") return { ok: false, error: "PIN lama salah. Lupa? Keluar lalu masuk lagi ke akun, kemudian atur PIN baru dalam 10 menit." };
  if (r.value !== "ok") return { ok: false, error: "PIN harus 4 sampai 8 angka." };
  done();
  return { ok: true, info: "PIN tersimpan. Diary sekarang terkunci otomatis." };
}

export async function removeDiaryPin(pin: string): Promise<DiaryResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  if (!(await allowRequest("diary-pin", 20, 10 * 60_000))) return { ok: false, error: RATE_MSG };
  const r = await rpcText("diary_remove_pin", { p_pin: pin });
  if ("error" in r) return { ok: false, error: r.error };
  if (r.value !== "ok") return { ok: false, error: "PIN salah." };
  done();
  return { ok: true, info: "Kunci PIN dimatikan." };
}

export async function setDiaryPaper(key: string): Promise<DiaryResult> {
  if (isDemoMode) return { ok: true };
  const p = PAPERS.find((x) => x.key === key);
  if (!p) return { ok: false, error: "Kertas tidak dikenal." };
  if (!p.free && !(await diaryFull())) return { ok: false, error: `Kertas ${p.label} khusus member Plus.` };
  const supabase = await createClient();
  const { error } = await supabase.rpc("diary_set_paper", { p_paper: key });
  if (error) return { ok: false, error: friendly(error.message) };
  done();
  return { ok: true };
}

export type EntryInput = { id?: string | null; title?: string; body: string; mood?: string | null; paper?: string; entry_at?: string | null };

export async function saveDiaryEntry(input: EntryInput): Promise<DiaryResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Silakan masuk dulu." };
  const body = String(input.body ?? "").replace(/\r/g, "").trim().slice(0, 20000);
  if (!body) return { ok: false, error: "Tulis dulu isi catatannya." };
  const full = await diaryFull();
  const paperDef = PAPERS.find((p) => p.key === input.paper) ?? PAPERS[0];
  if (!paperDef.free && !full) return { ok: false, error: `Kertas ${paperDef.label} khusus member Plus.` };
  const entry_at = input.entry_at && !Number.isNaN(Date.parse(input.entry_at)) ? new Date(input.entry_at).toISOString() : new Date().toISOString();
  const row = {
    title: String(input.title ?? "").replace(/\s+/g, " ").trim().slice(0, 120) || null,
    body,
    mood: MOODS.some((m) => m.key === input.mood) ? input.mood : null,
    paper: paperDef.key,
    entry_at,
    day: new Date(new Date(entry_at).getTime() + 7 * 3600_000).toISOString().slice(0, 10),
    updated_at: new Date().toISOString(),
  };
  const supabase = await createClient();
  if (input.id) {
    const { error } = await supabase.from("diary_entries").update(row).eq("id", input.id);
    if (error) return { ok: false, error: friendly(error.message) };
    done();
    return { ok: true, id: input.id };
  }
  const limit = await getLimit("diary");
  if (limit !== null && (await diaryMonthCount()) >= limit)
    return { ok: false, error: `Paket Gratis bisa menulis ${limit} catatan per bulan. Bulan depan bisa lagi, atau buka Plus untuk menulis tanpa batas.` };
  const { data, error } = await supabase.from("diary_entries").insert(row).select("id").single();
  if (error) return { ok: false, error: friendly(error.message) };
  // Poin Teman Tumbuh: sekali per hari untuk catatan pertama.
  let points = 0;
  const { error: e2 } = await supabase.from("game_claims").insert({ kind: "diary", points: DIARY_POINTS, day: todayJakarta() });
  if (!e2) points = DIARY_POINTS;
  done();
  for (const p of ["/today", "/dashboard"]) revalidatePath(p);
  return { ok: true, id: data?.id as string, points };
}

export async function deleteDiaryEntry(id: string): Promise<DiaryResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const supabase = await createClient();
  const { error } = await supabase.from("diary_entries").delete().eq("id", id);
  if (error) return { ok: false, error: friendly(error.message) };
  done();
  return { ok: true };
}

async function readEntry(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("diary_entries").select("title, body, pinned").eq("id", id).maybeSingle();
  return data as { title: string | null; body: string; pinned: boolean } | null;
}

export async function pinDiaryEntry(id: string): Promise<DiaryResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  if (!(await diaryFull())) return { ok: false, error: PLUS };
  const e = await readEntry(id);
  if (!e) return { ok: false, error: LOCKED };
  const supabase = await createClient();
  const { error } = await supabase.from("diary_entries").update({ pinned: !e.pinned }).eq("id", id);
  if (error) return { ok: false, error: friendly(error.message) };
  done();
  return { ok: true };
}

/** Kalimat yang dipilih (atau baris pertama) masuk Jurnal Syukur hari ini. Plus. */
export async function diaryToSyukur(id: string, text?: string): Promise<DiaryResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  if (!(await diaryFull())) return { ok: false, error: PLUS };
  const e = await readEntry(id);
  if (!e) return { ok: false, error: LOCKED };
  const line = String(text || e.title || e.body.split("\n").find((l) => l.trim()) || "").trim().slice(0, 200);
  if (!line) return { ok: false, error: "Tidak ada kalimat untuk disimpan." };
  const supabase = await createClient();
  const today = todayJakarta();
  const { data } = await supabase.from("gratitude_entries").select("items, mood").eq("entry_date", today).maybeSingle();
  const items = [...((data?.items as string[] | null) ?? []), line].filter((x, i, arr) => arr.indexOf(x) === i).slice(0, 6);
  const { error } = await supabase.from("gratitude_entries").upsert({ entry_date: today, items, mood: (data?.mood as number | null) ?? null }, { onConflict: "user_id,entry_date" });
  if (error) return { ok: false, error: "Belum bisa menyimpan ke Jurnal Syukur." };
  for (const p of ["/kebiasaan", "/today"]) revalidatePath(p);
  return { ok: true, info: "Masuk ke Jurnal Syukur hari ini 🙏" };
}

/** Jadikan rencana besok di Hari ini (ikut batas rencana harian paket). Semua paket. */
export async function diaryToPlan(text: string): Promise<DiaryResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const title = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (!title) return { ok: false, error: "Tulis rencananya dulu." };
  const f = new FormData();
  f.set("title", title);
  f.set("date", todayJakarta(1));
  const r = await addDaily({}, f);
  if (r?.error) return { ok: false, error: r.error };
  return { ok: true, info: "Masuk ke rencana besok di Hari ini." };
}

/** Bagikan salinan teks ke Linimasa (hanya bila pemilik sengaja menekan). Plus. */
export async function diaryToLinimasa(text: string): Promise<DiaryResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const a = await getAccount();
  if (a.tier === "free" && !isAdmin(a.role)) return { ok: false, error: "Membagikan ke Linimasa khusus member Plus." };
  const body = String(text ?? "").trim().slice(0, 500);
  if (!body) return { ok: false, error: "Tidak ada yang dibagikan." };
  const r = await postMoment({ kind: "thought", body });
  return r.ok ? { ok: true, info: "Dibagikan ke Linimasa teman dekat." } : { ok: false, error: r.error };
}

// ---------- Halaman Kreatif (SQL 113) ----------
const KREATIF_NOT_READY = "Halaman Kreatif aktif setelah admin menjalankan SQL 113.";
const kFriendly = (m: string) => (/kind|page|thumb|schema cache|diary_kreatif/i.test(m) ? KREATIF_NOT_READY : friendly(m));

export type KreatifInput = { id?: string | null; title?: string; mood?: string | null; paper?: string; entry_at?: string | null; page: JournalPage; thumb?: string | null; body?: string | null };

export async function saveKreatif(input: KreatifInput): Promise<DiaryResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const { user } = await getMe();
  if (!user) return { ok: false, error: "Silakan masuk dulu." };
  const page = sanitizePage(input.page);
  if (!page) return { ok: false, error: "Isi halaman tidak terbaca. Coba lagi." };
  if (!page.els.length) return { ok: false, error: "Halaman masih kosong. Coret, tulis, atau tempel sesuatu dulu." };
  if (JSON.stringify(page).length > 2_500_000) return { ok: false, error: "Halaman terlalu penuh (foto/coretan terlalu banyak). Hapus beberapa lalu simpan lagi." };
  const full = await diaryFull();
  const paperDef = PAPERS.find((p) => p.key === input.paper) ?? PAPERS[0];
  if (!full) {
    if (!paperDef.free) return { ok: false, error: `Kertas ${paperDef.label} khusus member Plus.` };
    const plus = plusOnlyIn(page);
    if (plus) return { ok: false, error: `${plus} khusus member Plus. Hapus dulu atau buka Plus.` };
  }
  const thumb = typeof input.thumb === "string" && /^data:image\/(webp|jpeg|png);base64,/.test(input.thumb) && input.thumb.length <= 90000 ? input.thumb : null;
  const text = String(input.body ?? "").replace(/\r/g, "").trim() || pageText(page);
  const entry_at = input.entry_at && !Number.isNaN(Date.parse(input.entry_at)) ? new Date(input.entry_at).toISOString() : new Date().toISOString();
  const row = {
    kind: "kreatif",
    title: String(input.title ?? "").replace(/\s+/g, " ").trim().slice(0, 120) || null,
    body: (text || "🎨 Halaman kreatif").slice(0, 20000),
    mood: MOODS.some((m) => m.key === input.mood) ? input.mood : null,
    paper: paperDef.key,
    page,
    thumb,
    entry_at,
    day: new Date(new Date(entry_at).getTime() + 7 * 3600_000).toISOString().slice(0, 10),
    updated_at: new Date().toISOString(),
  };
  const supabase = await createClient();
  if (input.id) {
    const { error } = await supabase.from("diary_entries").update(row).eq("id", input.id);
    if (error) return { ok: false, error: kFriendly(error.message) };
    done();
    return { ok: true, id: input.id };
  }
  const limit = await getLimit("diary_kreatif");
  if (limit !== null && (await kreatifMonthCount()) >= limit)
    return { ok: false, error: `Paket Gratis bisa membuat ${limit} Halaman Kreatif per bulan. Bulan depan bisa lagi, atau buka Plus untuk tanpa batas.` };
  const { data, error } = await supabase.from("diary_entries").insert(row).select("id").single();
  if (error) return { ok: false, error: kFriendly(error.message) };
  let points = 0;
  const { error: e2 } = await supabase.from("game_claims").insert({ kind: "diary", points: DIARY_POINTS, day: todayJakarta() });
  if (!e2) points = DIARY_POINTS;
  done();
  for (const p of ["/today", "/dashboard"]) revalidatePath(p);
  return { ok: true, id: data?.id as string, points };
}

/** Isi kanvas satu halaman (tidak ikut daftar supaya Diary tetap ringan). */
export async function getKreatifPage(id: string): Promise<{ page?: JournalPage; error?: string }> {
  if (isDemoMode) return { page: { v: 1, els: [] } };
  const supabase = await createClient();
  const { data, error } = await supabase.from("diary_entries").select("page").eq("id", id).maybeSingle();
  if (error) return { error: kFriendly(error.message) };
  if (!data) return { error: LOCKED };
  return { page: sanitizePage((data as { page: unknown }).page) ?? { v: 1, els: [] } };
}

/** Teks hasil baca tulisan tangan (Pro AI) disimpan sebagai isi catatan supaya bisa dicari. */
export async function setKreatifText(id: string, text: string): Promise<DiaryResult> {
  if (isDemoMode) return { ok: false, error: DEMO };
  const body = String(text ?? "").replace(/\r/g, "").trim().slice(0, 20000);
  if (!body) return { ok: false, error: "Teksnya kosong." };
  const supabase = await createClient();
  const { error } = await supabase.from("diary_entries").update({ body, updated_at: new Date().toISOString() }).eq("id", id).eq("kind", "kreatif");
  if (error) return { ok: false, error: kFriendly(error.message) };
  done();
  return { ok: true, info: "Tulisan tersimpan di catatan ini dan bisa dicari." };
}
