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

export async function getDiary() {
  const [status, full, limit, used] = await Promise.all([diaryStatus(), diaryFull(), getLimit("diary"), diaryMonthCount()]);
  let entries: DiaryEntry[] = [];
  let flashback: (DiaryEntry & { ago: string })[] = [];
  if (isDemoMode) {
    entries = [{ id: "demo-1", title: "Hari yang panjang", body: "Hari ini capek sekali, tapi pesanan katering akhirnya selesai. Besok mau istirahat sebentar lalu lanjut bikin konten.", mood: "lelah", paper: "garis", pinned: false, entry_at: new Date().toISOString(), updated_at: new Date().toISOString() }];
  } else if (status.ready && status.open) {
    const supabase = await createClient();
    const { data } = await supabase.from("diary_entries").select(COLS).order("pinned", { ascending: false }).order("entry_at", { ascending: false }).limit(300);
    entries = (data ?? []) as DiaryEntry[];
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
  return { status, full, limit, used, entries, flashback };
}
