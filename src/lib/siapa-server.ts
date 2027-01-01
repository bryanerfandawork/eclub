import "server-only";
import { getAssessmentResults, getWheelHistory } from "./data";
import { getDiscResult } from "./disc/server";
import { getJalur } from "./jalur/server";
import { PLACEMENT_KEY, type Placement } from "./placement";
import type { Self } from "./siapa";

/** Hasil terakhir kelima tes milik member yang sedang masuk. Sumbernya sama dengan Kartu Karakter. */
export async function getSelf(): Promise<Self> {
  const [placed, jalur, disc, ew, wheel] = await Promise.all([
    getAssessmentResults(PLACEMENT_KEY, 1),
    getJalur(),
    getDiscResult(),
    getAssessmentResults("8-wheel-entrepreneur", 1),
    getWheelHistory(1),
  ]);
  return {
    placement: (placed[0]?.scores as unknown as { placement?: Placement } | undefined)?.placement ?? null,
    jalur: jalur?.result ?? null,
    gaya: disc?.result.natural.primary ?? null,
    usaha: ew[0]?.scores ?? null,
    hidup: (wheel[0]?.scores as unknown as Record<string, number> | undefined) ?? null,
  };
}
