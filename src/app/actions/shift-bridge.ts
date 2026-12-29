"use server";

import { getMyShift } from "@/lib/shift-server";
import type { MyShiftShop } from "@/lib/shift";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/supabase/config";

export type BridgeKind = "mulai" | "selesai" | "beres" | "shift-mulai" | "shift-selesai";
export type BridgeTask = { id: string; ws: string; title: string; ws_name: string; /** Aktivitasnya memakai Mulai kerjakan. */ timer: boolean; started: boolean };
export type BridgeView =
  | { type: "shift"; key: string; shop: MyShiftShop; plan: string; planName: string; starts: string; ends: string }
  | { type: "end"; key: string; shopName: string; planName: string; ends: string | null; allDone: boolean }
  | { type: "tasks"; after: "mulai" | "selesai"; tasks: BridgeTask[]; count: number };

const UUID = /^[0-9a-f-]{36}$/;

/**
 * Pop-up sambungan Shift dan Aktivitas (SQL 156). id = Aktivitas untuk mulai/selesai/beres, bisnis untuk shift-*.
 * null = tidak ada yang perlu ditanyakan.
 */
export async function getBridge(kind: BridgeKind, id: string): Promise<BridgeView | null> {
  if (isDemoMode || !UUID.test(id)) return null;
  const fromShift = kind === "shift-mulai" || kind === "shift-selesai";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shift_bridge", fromShift ? { p_shop: id } : { p_ws: id });
  if (error || !data) return null;
  const b = data as { shops: string[]; count: number; running: boolean; tasks: BridgeTask[] };
  if (!b.shops.length) return null;

  if (fromShift) {
    if (!b.count || (kind === "shift-mulai" && b.running)) return null;
    return { type: "tasks", after: kind === "shift-mulai" ? "mulai" : "selesai", tasks: b.tasks, count: b.count };
  }

  const my = await getMyShift();
  if (!my) return null;
  if (kind === "mulai") {
    // Hanya saat memang terjadwal: mulai paling cepat 3 jam lagi dan jamnya belum lewat.
    if (my.running) return null;
    const now = Date.now();
    const hit = my.shops
      .filter((s) => b.shops.includes(s.id))
      .flatMap((shop) => shop.mine_days.filter((d) => !d.done && Date.parse(d.starts) - now < 3 * 3600_000 && Date.parse(d.ends) > now).map((d) => ({ shop, d })))
      .sort((x, y) => x.d.starts.localeCompare(y.d.starts))[0];
    if (!hit) return null;
    return { type: "shift", key: `${hit.d.plan}-${hit.d.day}`, shop: hit.shop, plan: hit.d.plan, planName: hit.shop.plans.find((p) => p.id === hit.d.plan)?.name ?? "", starts: hit.d.starts, ends: hit.d.ends };
  }
  const run = my.running;
  if (!run || !b.shops.includes(run.shop_id) || (kind === "beres" && b.count > 0)) return null;
  return { type: "end", key: run.id, shopName: run.shop_name, planName: run.plan_name, ends: run.plan_end, allDone: b.count === 0 };
}
