import "server-only";
import { aiConfigured } from "./ai";
import { getMe } from "./me";
import { getLimit } from "./plans";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { parseYearChallenge, type YearChallenge } from "./dream-pace";

export type DreamAi = { ringkasan: string; langkah: { judul: string; kapan: string; alasan: string }[] };
/** Saran AI per mimpi di ai_notes (kind "tantangan", nama lama dari Tantangan Tahunan supaya simpanan lama tetap terbaca). */
export const DREAM_AI_KIND = "tantangan";
export const dreamAiKey = (dreamId: string) => `mimpi_${dreamId}`;

/** Pilihan 1/3/5 tahun lama milik anggota (hanya dibaca). */
export async function getOldYear(): Promise<YearChallenge | null> {
  if (isDemoMode) return null;
  const me = await getMe();
  if (!me.user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("year_challenge").eq("id", me.user.id).maybeSingle();
  return parseYearChallenge(data?.year_challenge);
}

export async function getDreamAdvice(dreamId: string): Promise<{ year: YearChallenge | null; ai: DreamAi | null; access: "on" | "locked" | "off" }> {
  if (isDemoMode) return { year: null, ai: null, access: "off" };
  const supabase = await createClient();
  const [year, coach, notes] = await Promise.all([
    getOldYear(),
    getLimit("ai_coach"),
    supabase.from("ai_notes").select("content, created_at").eq("kind", DREAM_AI_KIND).like("period", `%\\_${dreamId}`).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  return { year: year?.dream_id === dreamId ? year : null, ai: (notes.data?.content as DreamAi | undefined) ?? null, access: !aiConfigured() ? "off" : coach === 0 ? "locked" : "on" };
}
