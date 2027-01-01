import "server-only";
import { getAssessmentResults, getConsistency, getDreams, getWheelHistory } from "./data";
import { getMainDream } from "./dream-daily-server";
import { getDiscResult } from "./disc/server";
import { getJalur } from "./jalur/server";
import { PLACEMENT_KEY, type Placement } from "./placement";
import { getIncomeNow } from "./income-notes-server";
import { summarize } from "./income";
import { getOwnBiz } from "./own-biz";
import { getMyShops } from "./shop-server";
import type { Life, Self } from "./siapa";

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

/** Mimpi, bisnis, uang, dan kegiatan untuk kesimpulan Growth Compass. Bagian yang gagal dibaca dianggap belum ada. */
export async function getLife(): Promise<Life> {
  const [dreams, d, inc, own, shops, cons] = await Promise.all([
    getDreams(),
    getMainDream(),
    getIncomeNow().catch(() => null),
    getOwnBiz().catch(() => null),
    getMyShops().catch(() => null),
    getConsistency().catch(() => null),
  ]);
  const sum = inc ? summarize(inc, dreams) : null;
  const names = new Map((shops?.list ?? []).map((x) => [x.id, x.name]));
  return {
    dream: d ? { title: d.title, target: d.target_amount ? Number(d.target_amount) : null, saved: Number(d.saved_amount) || 0 } : null,
    biz: (own?.own ?? []).map((id) => names.get(id)).filter((x): x is string => !!x),
    money: sum && (sum.active + sum.massive + sum.passive > 0 || sum.expense > 0) ? { surplus: sum.surplus, need: sum.need } : null,
    days: cons?.week7?.activeDays ?? 0,
  };
}
