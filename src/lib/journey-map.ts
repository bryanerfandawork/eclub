import "server-only";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { demoActions } from "./demo";
import { dreamProgress } from "./format";
import { isEmergency, type Dream } from "./types";

export type PathStep = { id: string; title: string; done: boolean };
export type DreamPath = { id: string; title: string; category: string; pct: number; steps: PathStep[]; emergency: boolean; target: number | null; saved: number; fundPct: number | null; stepPct: number | null };

export const DREAM_ICON: Record<string, string> = {
  Karier: "🏢",
  Bisnis: "🏪",
  Keuangan: "💰",
  Keluarga: "🏡",
  Pendidikan: "🎓",
  Kesehatan: "💪",
  Perjalanan: "✈️",
  Spiritual: "🕌",
  Sosial: "🤝",
  Lainnya: "⭐",
};

/** Jalur tiap mimpi aktif: langkah-langkah mimpi berurutan (yang pertama dibuat = paling depan). */
export async function getDreamPaths(dreams: Dream[], max = 4): Promise<DreamPath[]> {
  const active = dreams
    .filter((d) => d.status === "active")
    .sort((a, b) => Number(isEmergency(a)) - Number(isEmergency(b)))
    .slice(0, max);
  if (!active.length) return [];
  let rows: { id: string; dream_id: string; title: string; done: boolean }[] = [];
  if (isDemoMode) rows = demoActions;
  else {
    const supabase = await createClient();
    const { data } = await supabase
      .from("dream_actions")
      .select("id, dream_id, title, done")
      .in("dream_id", active.map((d) => d.id))
      .order("created_at", { ascending: true })
      .limit(400);
    rows = (data ?? []) as typeof rows;
  }
  return active.map((d) => {
    const steps = rows.filter((r) => r.dream_id === d.id).map((r) => ({ id: r.id, title: r.title, done: r.done }));
    // Kemajuan = dana terkumpul bila ada target dana, selain itu langkah yang selesai.
    const byStep = steps.length ? Math.round((steps.filter((s) => s.done).length / steps.length) * 100) : 0;
    const pct = d.target_amount ? dreamProgress(d.target_amount, d.saved_amount) : byStep;
    return {
      id: d.id,
      title: d.title,
      category: d.category,
      pct,
      steps,
      emergency: isEmergency(d),
      target: d.target_amount ?? null,
      saved: d.saved_amount ?? 0,
      fundPct: d.target_amount ? dreamProgress(d.target_amount, d.saved_amount) : null,
      stepPct: steps.length ? byStep : null,
    };
  });
}
