import "server-only";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getAccount, getLimit, isAdmin } from "./plans";
import { todayJakarta } from "./format";
import type { DiaryEntry, DiaryStatus } from "./diary";

export const DIARY_POINTS = 2;

/** Plus, Pro AI, Trial Plus, dan admin = Diary lengkap. */
export async function diaryFull() {
  const a = await getAccount();
  return a.tier !== "free" || isAdmin(a.role);
}

export async function diaryStatus(): Promise<DiaryStatus> {
  if (isDemoMode) return { ready: true, hasPin: false, open: true, until: null, waitUntil: null, paper: "garis" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("diary_status");
  if (error || !data) return { ready: false, hasPin: false, open: true, until: null, waitUntil: null, paper: "garis" };
  const d = data as { has_pin: boolean; open: boolean; until: string | null; wait_until: string | null; paper: string };
  return { ready: true, hasPin: d.has_pin, open: d.open, until: d.until, waitUntil: d.wait_until, paper: d.paper || "garis" };
}

/** Jumlah catatan baru bulan ini (tetap terbaca walau Diary terkunci). */
export async function diaryMonthCount(): Promise<number> {
  if (isDemoMode) return 0;
  const supabase = await createClient();
  const { data } = await supabase.rpc("diary_month_count");
  return Number(data ?? 0);
}

const COLS = "id, title, body, mood, paper, pinned, entry_at, updated_at";
/** Kolom Halaman Kreatif (SQL 113). Sebelum SQL 113 dijalankan, daftar tetap terbaca dengan COLS lama. */
const COLS2 = COLS + ", kind, thumb";

/** Jumlah Halaman Kreatif bulan ini (batas Gratis). 0 sebelum SQL 113. */
export async function kreatifMonthCount(): Promise<number> {
  if (isDemoMode) return 0;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("diary_kreatif_count");
  return error ? 0 : Number(data ?? 0);
}

export async function getDiary() {
  const [status, full, limit, used, kLimit, kUsed] = await Promise.all([diaryStatus(), diaryFull(), getLimit("diary"), diaryMonthCount(), getLimit("diary_kreatif"), kreatifMonthCount()]);
  let entries: DiaryEntry[] = [];
  let flashback: (DiaryEntry & { ago: string })[] = [];
  if (isDemoMode) {
    entries = [{ id: "demo-1", title: "Hari yang panjang", body: "Hari ini capek sekali, tapi pesanan katering akhirnya selesai. Besok mau istirahat sebentar lalu lanjut bikin konten.", mood: "lelah", paper: "garis", pinned: false, entry_at: new Date().toISOString(), updated_at: new Date().toISOString() }];
  } else if (status.ready && status.open) {
    const supabase = await createClient();
    const list = (cols: string) => supabase.from("diary_entries").select(cols).order("pinned", { ascending: false }).order("entry_at", { ascending: false }).limit(300);
    let res = await list(COLS2);
    if (res.error) res = await list(COLS);
    entries = (res.data ?? []) as unknown as DiaryEntry[];
    if (full) {
      const days = [
        { day: todayJakarta(-365), ago: "Setahun lalu" },
        { day: todayJakarta(-30), ago: "Sebulan lalu" },
        { day: todayJakarta(-7), ago: "Seminggu lalu" },
      ];
      const { data: fb } = await supabase.from("diary_entries").select(COLS + ", day").in("day", days.map((d) => d.day)).order("entry_at").limit(3);
      flashback = ((fb ?? []) as unknown as (DiaryEntry & { day: string })[]).map((e) => ({ ...e, ago: days.find((d) => d.day === e.day)?.ago ?? "" }));
    }
  }
  return { status, full, limit, used, kLimit, kUsed, entries, flashback };
}

/**
 * Kilas Balik Diary untuk kartu di Hari ini (Plus). Hanya tanggal, TANPA isi catatan,
 * jadi aman walau Diary terkunci atau HP dilihat orang lain.
 */
export async function diaryFlashbackHint(): Promise<string | null> {
  if (isDemoMode || !(await diaryFull())) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("diary_active_days", { p_from: todayJakarta(-365) });
  if (error || !data) return null;
  const days = new Set((data as (string | { diary_active_days: string })[]).map((r) => (typeof r === "string" ? r : r.diary_active_days)));
  if (days.has(todayJakarta(-365))) return "Setahun lalu";
  if (days.has(todayJakarta(-30))) return "Sebulan lalu";
  if (days.has(todayJakarta(-7))) return "Seminggu lalu";
  return null;
}
